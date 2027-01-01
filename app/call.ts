import { inLocalTime } from "../lib/words.ts";

export async function call<T>(path: string, options: { method?: string; key?: string; body?: unknown } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? "GET",
      headers: {
        ...(options.key ? { Authorization: `Bearer ${options.key}` } : {}),
        ...(options.body ? { "Content-Type": "application/json" } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new Error("We could not reach the site. Check your connection and try again.");
  }
  const data = await response.json().catch(() => null);
  if (response.ok && data) return data as T;
  if (data?.error) throw new Error(data.resetsAt ? inLocalTime(data.error, data.resetsAt) : data.error);
  throw new Error(
    response.status === 403
      ? "Our firewall stopped that text. This can happen when it holds code. Take the code out and try again."
      : "Something went wrong on our side. Please try again.",
  );
}

// The key sits after the # in the address, which browsers never send to a server or a log.
export const keyInAddress = () => window.location.hash.slice(1);

// An answer only counts during the visit that asked for it. Otherwise one page's content could be
// shown above another page's boxes and delete button. Coming back to the same address is a new
// visit, because everything was loaded again. Call this before asking, and the result afterwards.
let visit = 0;
let listening = false;
export function sameVisit(asked: string): () => boolean {
  if (!listening) window.addEventListener("hashchange", () => (visit += 1));
  listening = true;
  const mine = visit;
  return () => visit === mine && keyInAddress() === asked;
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong.");
