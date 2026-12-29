import type { CheckResult } from "./check.ts";
import type { SampleName } from "./samples.ts";

// The address is public, so a caller must not be able to run up the bill. Each sample is
// checked at most once every ten minutes per server instance, however many calls arrive,
// and at most 40 times a day. This lives in memory, so it is not a true daily total across
// instances. The real caps need the database.
const KEEP_MS = 10 * 60 * 1000;
const PER_DAY = 40;

type Run = { at: number; result: Promise<CheckResult> };

export function sampleRunner(check: (sample: SampleName) => Promise<CheckResult>) {
  const runs = new Map<SampleName, Run>();
  let day = "";
  let used = 0;

  return async (sample: SampleName, now = Date.now()) => {
    const held = runs.get(sample);
    if (held && now - held.at < KEEP_MS) return { ...(await held.result), reused: true };

    const today = new Date(now).toISOString().slice(0, 10);
    if (today !== day) {
      day = today;
      used = 0;
    }
    if (used >= PER_DAY) return null;
    used += 1;

    // A failed run is held too, so errors cannot be used to force more model calls.
    const result = check(sample);
    runs.set(sample, { at: now, result });
    return { ...(await result), reused: false };
  };
}
