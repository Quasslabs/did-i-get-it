// The model points at passages in the reply. This file decides whether a passage is
// really there and whether it holds something to look at. It does NOT yet check that the
// passage belongs to the item the model paired it with: a wrong pairing can still give a
// wrong "Shown". That has to be solved and measured before real use.

export type Label = "Shown" | "Only claimed" | "Not mentioned";

export type Finding = {
  id: number;
  claimQuote?: string | null;
  evidenceQuote?: string | null;
};

const MIN_QUOTE = 8;
const isWord = (c: string | undefined) => c !== undefined && /[\p{L}\p{N}]/u.test(c);

// Lower case, single spaces, straight quotes. `at[i]` is where character i came from.
function normalise(text: string): { text: string; at: number[] } {
  let out = "";
  const at: number[] = [];
  for (let i = 0; i < text.length; i++) {
    let c = text[i];
    if (/\s/.test(c)) {
      if (out === "" || out.endsWith(" ")) continue;
      c = " ";
    } else if (c === "\u2019" || c === "\u2018") c = "'";
    else if (c === "\u201c" || c === "\u201d") c = '"';
    const lower = c.toLowerCase();
    out += lower.length === 1 ? lower : c;
    at.push(i);
  }
  return { text: out.trimEnd(), at };
}

// The whole sentence or sentences of the reply that hold the quote, copied from the reply
// itself, so a link is never cut short and a "not" is never left out.
export function passageFor(quote: string | null | undefined, reply: string): string | null {
  const q = normalise(quote ?? "").text;
  if (q.length < MIN_QUOTE) return null;
  const r = normalise(reply);
  let from = r.text.indexOf(q);
  while (from !== -1) {
    const to = from + q.length;
    const cutsStart = isWord(q[0]) && isWord(r.text[from - 1]);
    const cutsEnd = isWord(q[q.length - 1]) && isWord(r.text[to]);
    if (!cutsStart && !cutsEnd) break;
    from = r.text.indexOf(q, from + 1);
  }
  if (from === -1) return null;

  const first = r.at[from];
  const last = r.at[from + q.length - 1];
  let start = 0;
  for (const m of reply.matchAll(/[.!?]\s+|\n+/g)) {
    const next = m.index + m[0].length;
    if (next <= first) start = next;
    else if (m.index >= last) return reply.slice(start, m.index + 1).trim();
  }
  return reply.slice(start).trim();
}

function hasUsableLink(text: string): boolean {
  return (text.match(/https?:\/\/[^\s<>"')\]]+/gi) ?? []).some((raw) => {
    try {
      return /[a-z0-9]\.[a-z]{2,}$/i.test(new URL(raw.replace(/[.,;:!?]+$/, "")).hostname);
    } catch {
      return false;
    }
  });
}

const PICTURE_OR_FILE = /\b[\w-]+\.(png|jpe?g|gif|webp|pdf|mp4)\b/i;
const TESTS_PASSED = /(?<![\d/])([1-9]\d*)(?:\/\1)?\s+(?:tests?\s+)?pass(?:ed|ing)?\b/i;
// Unfinished, planned or failing work is never "Shown". Wrongly catching a finished item
// only lowers it to "Only claimed", which is the safe direction.
const NOT_FINISHED =
  /\b(?:not|never|cannot|will|later|soon|pending|todo)\b|n['\u2019]t\b|['\u2019]ll\b|(?<!\b0 )\bfail(?:ed|ing|s|ures?)?\b/i;

export function judge(
  finding: Finding | undefined,
  reply: string,
): { label: Label; quote: string | null } {
  const evidence = passageFor(finding?.evidenceQuote, reply);
  const claim = passageFor(finding?.claimQuote, reply);
  if (
    evidence &&
    !NOT_FINISHED.test(evidence) &&
    (hasUsableLink(evidence) || PICTURE_OR_FILE.test(evidence) || TESTS_PASSED.test(evidence))
  ) {
    return { label: "Shown", quote: evidence };
  }
  const said = claim ?? evidence;
  return said ? { label: "Only claimed", quote: said } : { label: "Not mentioned", quote: null };
}
