// Stops a loop from running up the bill during the proof. It lives in memory, so it
// is per server instance, not a true daily total. The real caps need the database.
const LIMIT = 40;
let day = "";
let used = 0;

export function takeOne(now = new Date()): boolean {
  const today = now.toISOString().slice(0, 10);
  if (today !== day) {
    day = today;
    used = 0;
  }
  if (used >= LIMIT) return false;
  used += 1;
  return true;
}
