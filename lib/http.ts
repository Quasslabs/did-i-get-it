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

// The personal AI key, when a caller sends one. A check's own key in this header means what it
// always did. Anything else is treated as a personal key, so a mistyped one is refused and never
// quietly starts a check that is on nobody's page.
export function personalKey(request: Request): string | undefined {
  const header = request.headers.get("authorization")?.trim();
  if (!header) return undefined;
  const token = bearer(request);
  return token && /^[pva]_/.test(token) ? undefined : (token ?? header);
}

// CloudFront writes this header itself and replaces one a caller sends (checked on the live
// site on 2026-12-29). X-Forwarded-For is not used: there, callers can add entries, and the last
// one is AWS's own. Without the header everyone shares one allowance, which is the safe side.
// One home gets a whole block of IPv6 addresses, so the first four groups stand for all of them.
export function visitorOf(headers: Headers): string {
  const value = headers.get("cloudfront-viewer-address")?.trim() ?? "";
  // It ends in a port: 1.2.3.4:5678, [2001:db8::1]:5678 or 2001:db8::1:5678.
  const bracketed = /^\[([^\]]+)\]/.exec(value)?.[1];
  // Cut the port first. A short port can also be read as one more group of an IPv6 address.
  const cut = value.replace(/:\d{1,5}$/, "");
  const address = bracketed ?? (isIPv4(cut) || isIPv6(cut) ? cut : value);
  if (isIPv4(address)) return address;
  if (!isIPv6(address)) return "unknown";
  // The URL parser writes every form of an IPv6 address the same way.
  const [head, tail] = new URL(`http://[${address}]`).hostname.slice(1, -1).split("::");
  const front = head ? head.split(":") : [];
  const back = tail ? tail.split(":") : [];
  const all = [...front, ...Array(Math.max(0, 8 - front.length - back.length)).fill("0"), ...back];
  if (all.slice(0, 5).every((g) => g === "0") && all[5] === "ffff") {
    const n = [all[6], all[7]].map((g) => parseInt(g, 16));
    return `${n[0] >> 8}.${n[0] & 255}.${n[1] >> 8}.${n[1] & 255}`;
  }
  return `${all.slice(0, 4).join(":")}::/64`;
}

export async function answer(work: () => Promise<unknown>): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  try {
    return Response.json((await work()) ?? { ok: true }, { headers });
  } catch (error) {
    if (error instanceof ServiceError) {
      const { message, status, resetsAt } = error;
      return Response.json({ error: message, ...(resetsAt ? { resetsAt } : {}) }, { status, headers });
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
