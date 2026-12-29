import { isIPv4, isIPv6 } from "node:net";
import { ServiceError } from "./service.ts";

const MAX_BODY = 100_000;

export async function limitedText(request: Request): Promise<string> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of (request.body ?? []) as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size > MAX_BODY) throw new ServiceError(413, "That is too long.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function readBody(request: Request): Promise<Record<string, unknown>> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    throw new ServiceError(415, "Send this as JSON.");
  }
  const raw = await limitedText(request);
  try {
    const body = JSON.parse(raw);
    if (body && typeof body === "object" && !Array.isArray(body)) return body;
  } catch {
    // Falls through to the same plain message.
  }
  throw new ServiceError(400, "That was not readable JSON.");
}

export const bearer = (request: Request) =>
  /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];

// The last address is the one added closest to us. Earlier ones can be made up by the caller.
// One home gets a whole block of IPv6 addresses, so the first four groups stand for all of them.
export function visitorOf(headers: Headers): string {
  const last = headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "";
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(last)?.[1];
  if (mapped) return mapped;
  if (isIPv4(last)) return last;
  if (!isIPv6(last)) return "unknown";
  const [head, tail] = last.toLowerCase().split("%")[0].split("::");
  const front = head ? head.split(":") : [];
  const back = tail ? tail.split(":") : [];
  const all = tail === undefined ? front : [...front, ...Array(Math.max(0, 8 - front.length - back.length)).fill("0"), ...back];
  return `${all.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

export async function answer(work: () => Promise<unknown>): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  try {
    return Response.json((await work()) ?? { ok: true }, { headers });
  } catch (error) {
    if (error instanceof ServiceError) {
      return Response.json({ error: error.message }, { status: error.status, headers });
    }
    // Never log the error whole: a database error can carry the text someone pasted.
    const e = error as { name?: string; code?: string };
    console.error("request failed", e?.name, e?.code);
    return Response.json(
      { error: "Something went wrong on our side. Please try again." },
      { status: 500, headers },
    );
  }
}
