import { createHmac } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import type { Query } from "./db.ts";

// The same text gets the same answer, without asking the model again. An answer is only ever
// taken from a check that is still open, and only what the model itself wrote is taken.

export type Answer<T> = { value: T; tookMs: number };
export type Saved<T> = (query: Query, code: string) => Promise<Answer<T> | undefined>;

// Two texts are the same when only line endings, spaces at the end of a line, or blank space
// around the whole text differ. Capitals, signs, words and spaces inside a line all count.
export const trimLines = (text: string) => text.split("\n").map((line) => line.trimEnd()).join("\n").trim();

// The version holds the model's id and the version of the prompts and rules. It is no secret, and
// needs not be: the code is stored beside the text it stands for, and is erased with it.
export const codeFor = (version: string | undefined, ...asked: unknown[]): string | null =>
  version ? createHmac("sha256", version).update(JSON.stringify(asked)).digest("hex") : null;

// A quick answer would tell a visitor that somebody had pasted the same text before. So a saved
// one waits about as long as the model took the first time, and never longer than one call may.
const MAX_WAIT_MS = 25_000;
const waitLike = (tookMs: number) => sleep(Math.min(MAX_WAIT_MS, tookMs * (0.85 + Math.random() * 0.3)));

export async function savedOrNew<T>(
  query: Query,
  code: string | null,
  saved: Saved<T>,
  work: () => Promise<T>,
): Promise<Answer<T>> {
  const old = code ? await saved(query, code) : undefined;
  if (old) {
    await waitLike(old.tookMs);
    return old;
  }
  const from = performance.now();
  const value = await work();
  return { value, tookMs: Math.round(performance.now() - from) };
}

// Called inside the transaction that saves an answer. When two people sent the same text at the
// same moment, the lock makes the second one wait for the first, and then use that answer.
export async function firstSaved<T>(query: Query, code: string | null, mine: Answer<T>, saved: Saved<T>): Promise<Answer<T>> {
  if (!code) return mine;
  await query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [code]);
  return (await saved(query, code)) ?? mine;
}
