import type { Label } from "../lib/labels.ts";
import type { Pair } from "./pairs.ts";

export type Got = { text: string; label: Label; quote: string | null };
export type Score = {
  expected: number;
  found: number;
  listed: number;
  shown: number;
  falseShown: string[];
  matched: number;
  rightLabel: number;
  missed: string[];
  wrongLabels: string[];
  invented: string[];
};

// Pairs each expected item with one listed item. Two requests merged into one listed item can
// only count once, so merging costs points. Uses the pairing that finds the most.
function assign(pair: Pair, got: Got[]): Map<number, number> {
  const owner = new Map<number, number>();
  const tryItem = (e: number, seen: Set<number>): boolean => {
    for (const [g, item] of got.entries()) {
      if (seen.has(g) || !pair.items[e][0].test(item.text)) continue;
      seen.add(g);
      const held = owner.get(g);
      if (held === undefined || tryItem(held, seen)) {
        owner.set(g, e);
        return true;
      }
    }
    return false;
  };
  pair.items.forEach((_, e) => tryItem(e, new Set()));
  return new Map([...owner].map(([g, e]) => [e, g]));
}

export function score(pair: Pair, got: Got[]): Score {
  const found = assign(pair, got);
  const owned = new Map([...found].map(([e, g]) => [g, e]));
  const falseShown: string[] = [];
  got.forEach((item, g) => {
    if (item.label !== "Shown") return;
    const e = owned.get(g);
    // A listed item that covers something unsupported must not be Shown, even when it also
    // covers something supported.
    // An extra item, made by splitting one request in two, is judged by whatever it matches.
    const covers = pair.items.filter(
      ([words], i) => (e === undefined || e === i || !found.has(i)) && words.test(item.text),
    );
    if (covers.length === 0 || covers.some(([, label]) => label !== "Shown")) {
      falseShown.push(`${item.text} <= ${item.quote}`);
    }
  });
  const wrongLabels: string[] = [];
  for (const [e, g] of found) {
    if (got[g].label !== pair.items[e][1]) wrongLabels.push(`${got[g].text}: ${got[g].label}, should be ${pair.items[e][1]}`);
  }
  return {
    expected: pair.items.length,
    found: found.size,
    listed: got.length,
    shown: got.filter((i) => i.label === "Shown").length,
    falseShown,
    matched: found.size,
    rightLabel: found.size - wrongLabels.length,
    missed: pair.items.filter((_, i) => !found.has(i)).map(([words]) => String(words)),
    wrongLabels,
    invented: got.filter((i) => !pair.items.some(([words]) => words.test(i.text))).map((i) => i.text),
  };
}
