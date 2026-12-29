// The model only points at passages in the reply. This file decides the label. "Shown" needs
// all of these, and each one is checked here, not by the model:
//   1. the passage really is in the reply
//   2. it holds a link, a file or a passing test count, inside the words the model pointed at
//   3. the sentence, and the heading above it, do not say the work is unfinished
//   4. the sentence shares enough words with the item to be about that item
// When in doubt the label drops to "Only claimed". Wrongly saying "Shown" is the worse mistake.

export type Label = "Shown" | "Only claimed" | "Not finished" | "Not mentioned";

export type Finding = {
  id: number;
  saysDone?: boolean | null;
  claimQuote?: string | null;
  evidenceQuote?: string | null;
};

export type Verdict = { label: Label; quote: string | null };

const MIN_QUOTE = 8;
const isWord = (c: string | undefined) => c !== undefined && /[\p{L}\p{N}]/u.test(c);

const FILE = /\b[\w-]+\.(?:png|jpe?g|gif|webp|pdf|mp4|mov|docx?|xlsx?|csv)\b/gi;
const LINK = /https?:\/\/[^\s<>"')\]]+/gi;
const TESTS =
  /(?:\b(\d+)\s*(?:\/|(?:out\s+)?of(?:\s+the)?)\s*)?\b(\d+)\s+(?:(?:[a-z-]+\s+){0,2}(?:tests?|checks?)\s+)?(?:are\s+|have\s+)?pass(?:ed|ing)?\b/gi;

const UNFINISHED =
  /\b(?:not|never|cannot|unable|will|later|soon|pending|todo|to-do|yet|still|almost|nearly|partly|partially|halfway|going to|plan(?:ning)? to|about to|working on|in progress|waiting|tomorrow|next week|should be|except|broken|blocked|unfinished|incomplete)\b|n['\u2019]t\b|['\u2019]ll\b|(?<!\b0 )\bfail(?:ed|ing|s|ures?)?\b/i;
const WRAPPED =
  /(?:,|\b(?:not|never|no|a|an|the|and|or|but|to|of|on|in|at|by|for|from|with|is|are|was|were|be|been|has|have|had|will|can|cannot|could|should|would|may|must|your|my|our|their|his|her|its|this|that|mr|mrs|ms|dr)\.?|n['\u2019]t)\s*$/i;
// "All done" says nothing about any one item.
const BLANKET = /\b(?:everything|all (?:is |are )?(?:done|finished|complete|ready|set)|(?:whole|entire|full) list|all (?:the |of the )?(?:items|points|things)|all of (?:it|them|this))\b/i;
const REMOVED = /\b(?:removed|deleted|dropped)\b/i;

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

type Segment = { start: number; end: number; heading: string | null };

// Sentences and list lines. A line break inside a wrapped sentence does not split it, so a
// "not" at the end of one line stays with the rest.
function segments(reply: string): Segment[] {
  const cuts = [0];
  for (const m of reply.matchAll(/[.!?]["')\]]*\s+(?=["'(\[]?[\p{Lu}\d*\u2022-])/gu)) cuts.push(m.index + m[0].length);
  for (const m of reply.matchAll(/\n[ \t]*(?=\n)|\n(?=[ \t]*(?:[-*\u2022]|\d+[.)])[ \t])/g)) cuts.push(m.index + m[0].length);
  for (const m of reply.matchAll(/([^\n]*)\n(?=[ \t]*\p{Lu})/gu)) {
    // A line that stops on a joining word was wrapped by the mail program, not ended by the writer.
    if (!WRAPPED.test(m[1])) cuts.push(m.index + m[0].length);
  }
  const starts = [...new Set(cuts)].sort((a, b) => a - b);

  let heading: string | null = null;
  return starts.map((start, i) => {
    const end = starts[i + 1] ?? reply.length;
    const text = reply.slice(start, end);
    if (text.trim().endsWith(":")) {
      heading = text.trim();
      return { start, end, heading: null };
    }
    const isBullet = /^\s*(?:[-*\u2022]|\d+[.)])\s/.test(text);
    if (!isBullet && text.trim() !== "") {
      const own = heading;
      heading = null;
      return { start, end, heading: own };
    }
    return { start, end, heading };
  });
}

type Passage = { text: string; context: string; from: number; to: number; start: number };

export function passageFor(quote: string | null | undefined, reply: string): Passage | null {
  const q = normalise(quote ?? "").text;
  const short = q.length < MIN_QUOTE && !proofs(q).length;
  if (q === "" || short) return null;
  const r = normalise(reply);
  let at = r.text.indexOf(q);
  while (at !== -1) {
    const cutsStart = isWord(q[0]) && isWord(r.text[at - 1]);
    const cutsEnd = isWord(q[q.length - 1]) && isWord(r.text[at + q.length]);
    if (!cutsStart && !cutsEnd) break;
    at = r.text.indexOf(q, at + 1);
  }
  if (at === -1) return null;

  const from = r.at[at];
  const to = r.at[at + q.length - 1] + 1;
  const inside = segments(reply).filter((s) => s.start < to && s.end > from);
  const start = inside[0].start;
  const text = reply.slice(start, inside[inside.length - 1].end);
  const heading = inside.map((s) => s.heading).find(Boolean);
  return {
    text: text.trim(),
    context: heading ? `${heading} ${text.trim()}` : text.trim(),
    from,
    to,
    start,
  };
}

function usableLink(raw: string): boolean {
  try {
    return /[a-z0-9]\.[a-z]{2,}$/i.test(new URL(raw.replace(/[.,;:!?]+$/, "")).hostname);
  } catch {
    return false;
  }
}

// Links, files and passing test counts in a text, with where each one sits.
export function proofs(text: string): { from: number; to: number }[] {
  const found: { from: number; to: number }[] = [];
  const add = (m: RegExpMatchArray) => found.push({ from: m.index!, to: m.index! + m[0].length });
  for (const m of text.matchAll(LINK)) if (usableLink(m[0])) add(m);
  if (!REMOVED.test(text)) for (const m of text.replace(LINK, (l) => " ".repeat(l.length)).matchAll(FILE)) add(m);
  for (const m of text.matchAll(TESTS)) {
    const partOfMore = /(?:\bof(?:\s+the)?|\/)\s*$/i.test(text.slice(0, m.index));
    if (Number(m[2]) > 0 && (m[1] === undefined || m[1] === m[2]) && !partOfMore) add(m);
  }
  return found;
}

const SMALL_WORDS = new Set(
  "a an and are as at be been but by can could do does for from get had has have i if in into is it its make me my new of on or our please so that the their them then there they this to too up us want was we were when where which with would you your should must need needs able add added put set let sure page site website app".split(" "),
);

function stem(word: string): string {
  const w = word.replace(/(?:ings?|ed|es|s|ly)$/, "").replace(/(.)\1$/, "$1").replace(/[ey]$/, "");
  return w.length >= 2 ? w : word;
}

function contentWords(text: string): Set<string> {
  const noHosts = text.replace(/https?:\/\/[^\s/]+/gi, " ");
  const words = noHosts.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return new Set(words.filter((w) => w.length > 1 && !SMALL_WORDS.has(w)).map(stem));
}

// Is this passage about this item? A plain word count, so a wrong pairing by the model cannot
// hand one item's link to another.
export function isAbout(item: string, passage: string): boolean {
  const wanted = contentWords(item);
  if (wanted.size === 0) return false;
  const there = contentWords(passage);
  const hits = [...wanted].filter((w) => there.has(w)).length;
  return hits >= Math.min(2, wanted.size) && hits / wanted.size >= 0.3;
}

function sharesAWord(item: string, passage: string): boolean {
  const there = contentWords(passage);
  return [...contentWords(item)].some((w) => there.has(w));
}

// "9 of 14 tests passed" is unfinished whatever anyone says about it.
function someTestsMissing(text: string): boolean {
  return [...text.matchAll(TESTS)].some((m) => m[1] !== undefined && Number(m[1]) < Number(m[2]) && /\b(?:test|check)s?\b/i.test(m[0]));
}

// Guards the list against items the model made up. Kept loose on purpose: losing something the
// person did ask for is worse than listing one thing too many.
export function usesWordsFrom(item: string, request: string): boolean {
  const words = contentWords(item);
  if (words.size === 0) return true;
  const there = contentWords(request);
  return [...words].filter((w) => there.has(w)).length / words.size >= 0.25;
}

export function judge(item: string, finding: Finding | undefined, reply: string): Verdict {
  const evidence = passageFor(finding?.evidenceQuote, reply);
  const claim = passageFor(finding?.claimQuote, reply);

  for (const passage of [evidence, claim]) {
    if (!passage || finding?.saysDone === false || UNFINISHED.test(passage.context)) continue;
    const whole = reply.slice(passage.start);
    const pointedAt = proofs(whole).some(
      (p) => p.from + passage.start < passage.to && p.to + passage.start > passage.from,
    );
    if (pointedAt && isAbout(item, passage.context)) return { label: "Shown", quote: passage.context };
  }

  const said = [claim, evidence].find((p) => p && !(BLANKET.test(p.context) && !sharesAWord(item, p.context)));
  if (!said) return { label: "Not mentioned", quote: null };
  if (someTestsMissing(said.context)) return { label: "Not finished", quote: said.context };
  // Both the model and the words must say so, because this label speaks for the other person.
  if (finding?.saysDone === false && UNFINISHED.test(said.context)) {
    return { label: "Not finished", quote: said.context };
  }
  return { label: "Only claimed", quote: said.context };
}

export type ReportStatus = "done" | "partly_done" | "not_done";

// For an AI that reports its own work. It names the status; these rules pick the label.
export function judgeReport(status: ReportStatus, evidence: string, note: string): Verdict {
  const quote = evidence.trim() || null;
  if (status !== "done") return { label: "Not finished", quote };
  const usable = proofs(evidence).length > 0 && !UNFINISHED.test(`${evidence} ${note}`);
  return { label: usable ? "Shown" : "Only claimed", quote };
}
