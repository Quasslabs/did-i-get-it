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

// An answer only counts while the address is still the one it was asked for. Otherwise one page's
// content could be shown above another page's boxes and delete button.
export const stillAt = (asked: string) => keyInAddress() === asked;

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong.");
