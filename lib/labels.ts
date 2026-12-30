// The model only points at passages in the reply. This file decides the label. "Shown" needs
// all of these, and each one is checked here, not by the model:
//   1. the passage really is in the reply
//   2. it holds a link, a file or a passing test count, inside the words the model pointed at
//   3. the sentence, and the heading above it, do not say the work is unfinished
//   4. the words around it are about that item, and not about another item on the list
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
const MAX_QUOTE = 2_000;
const MAX_LINKS = 20;
const isWord = (c: string | undefined) => c !== undefined && /[\p{L}\p{N}]/u.test(c);

const FILE = /\b[\w-]{1,80}\.(?:png|jpe?g|gif|webp|heic|svg|pdf|mp[34]|mov|docx?|xlsx?|pptx?|csv|txt|md|zip|srt|vtt|html?|json|py|ts|ics|rtf|odt|psd|wav|webm|m4a|epub)\b/gi;
const LINK = /https?:\/\/[^\s<>"')\]|\u2013\u2014\u2022\u2026\u2192\u3002]+/gi;
// Signs after a link that belong to the sentence. The look-behind keeps a long run of them quick.
export const LINK_END = /(?<![.,;:!?])[.,;:!?]+$/;
const TESTS =
  /(?:\b(\d+)\s*(?:\/|(?:out\s+)?of(?:\s+the)?)\s*)?\b(\d+)\s+(?:(?:[a-z-]+\s+){0,2}(?:tests?|checks?)\s+)?(?:are\s+|have\s+)?pass(?:ed|ing)?\b/gi;

const UNFINISHED =
  /\b(?:not|never|cannot|unable|will|later|soon|pending|todo|to-do|yet|still|almost|nearly|partly|partially|halfway|going to|plan(?:ning)? to|about to|working on|in progress|waiting|tomorrow|next week|should be|except|broken|blocked|unfinished|incomplete|missing|without|(?:is|are|was|went|goes) down|draft|to be done|tbd|so far)\b|n['\u2019]t\b|['\u2019]ll\b|(?<!\b0 )\bfail(?:ed|ing|s|ures?)?\b/i;
const WRAPPED =
  /(?:,|\b(?:not|never|no|a|an|the|and|or|but|to|of|on|in|at|by|for|from|with|is|are|was|were|be|been|has|have|had|will|can|cannot|could|should|would|may|must|your|my|our|their|his|her|its|this|that|mr|mrs|ms|dr)\.?|n['\u2019]t)\s*$/i;
// "All done" says nothing about any one item.
const BLANKET = /\b(?:everything|all (?:is |are )?(?:done|finished|complete|ready|set)|(?:whole|entire|full) list|all (?:the |of the )?(?:items|points|things)|all of (?:it|them|this))\b/i;
const REMOVED = /\b(?:removed|deleted|dropped)\b/i;

// Lower case, single spaces, straight quotes, and no stars or back ticks: an AI's reply is full
// of them, and the model leaves them out when it copies. `at[i]` is where character i came from.
function normalise(text: string): { text: string; at: number[] } {
  let out = "";
  const at: number[] = [];
  for (let i = 0; i < text.length; i++) {
    let c = text[i];
    if (c === "*" || c === "`") continue;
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

type Proof = { from: number; to: number };
type Segment = { start: number; end: number; heading: string | null };

// Everything about a reply that does not depend on the item, worked out once.
export type Prepared = { reply: string; plain: ReturnType<typeof normalise>; parts: (Segment & { proofs: Proof[]; testsMissing: boolean })[] };

export function prepare(reply: string): Prepared {
  const parts = segments(reply).map((s) => ({
    ...s,
    proofs: proofs(reply.slice(s.start, s.end)).map((p) => ({ from: p.from + s.start, to: p.to + s.start })),
    testsMissing: someTestsMissing(reply.slice(s.start, s.end)),
  }));
  return { reply, plain: normalise(reply), parts };
}

// Sentences and list lines. A line break inside a wrapped sentence does not split it, so a
// "not" at the end of one line stays with the rest.
function segments(reply: string): Segment[] {
  const cuts = [0];
  for (const m of reply.matchAll(/[.!?]["')\]]*\s+(?=["'(\[]?[\p{Lu}\d*\u2022-])/gu)) cuts.push(m.index + m[0].length);
  for (const m of reply.matchAll(/\n[ \t]*(?=\n)|\n(?=[ \t]*(?:[-*\u2022]|\d+[.)])[ \t])/g)) cuts.push(m.index + m[0].length);
  // Anchored to the start of a line. Without that, one very long line takes seconds.
  for (const m of reply.matchAll(/^([^\n]*)\n(?=[ \t]*\p{Lu})/gmu)) {
    // A line that stops on a joining word was wrapped by the mail program, not ended by the writer.
    if (!WRAPPED.test(m[1].slice(-40).trimEnd())) cuts.push(m.index + m[0].length);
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

type Passage = { context: string; from: number; to: number; parts: Prepared["parts"] };

export function passageFor(quote: string | null | undefined, prepared: Prepared): Passage | null {
  const { reply, plain, parts } = prepared;
  if (!quote || quote.length > MAX_QUOTE) return null;
  const q = normalise(quote).text;
  if (q === "" || (q.length < MIN_QUOTE && proofs(q).length === 0)) return null;
  let at = plain.text.indexOf(q);
  while (at !== -1) {
    const cutsStart = isWord(q[0]) && isWord(plain.text[at - 1]);
    const cutsEnd = isWord(q[q.length - 1]) && isWord(plain.text[at + q.length]);
    if (!cutsStart && !cutsEnd) break;
    at = plain.text.indexOf(q, at + 1);
  }
  if (at === -1) return null;

  const from = plain.at[at];
  const to = plain.at[at + q.length - 1] + 1;
  const inside = parts.filter((s) => s.start < to && s.end > from);
  return { context: contextOf(reply, inside), from, to, parts: inside };
}

function contextOf(reply: string, parts: Segment[]): string {
  const text = reply.slice(parts[0].start, parts[parts.length - 1].end).trim();
  const heading = parts.map((s) => s.heading).find(Boolean);
  return heading ? `${heading} ${text}` : text;
}

function usableLink(raw: string): boolean {
  try {
    return /[a-z0-9]\.[a-z]{2,}$/i.test(new URL(raw.replace(LINK_END, "")).hostname);
  } catch {
    return false;
  }
}

// Links, files and passing test counts in a text, with where each one sits.
export function proofs(text: string): Proof[] {
  const found: Proof[] = [];
  const add = (m: RegExpMatchArray) => found.push({ from: m.index!, to: m.index! + m[0].length });
  for (const m of text.matchAll(LINK)) {
    // The full stop or comma after a link ends the sentence. It is not part of the link.
    const link = m[0].replace(LINK_END, "");
    if (usableLink(link)) found.push({ from: m.index, to: m.index + link.length });
  }
  if (!REMOVED.test(text)) for (const m of text.replace(LINK, (l) => " ".repeat(l.length)).matchAll(FILE)) add(m);
  for (const m of text.matchAll(TESTS)) {
    const partOfMore = /(?:\bof(?:\s+the)?|\/)\s*$/i.test(text.slice(Math.max(0, m.index - 16), m.index));
    if (Number(m[2]) > 0 && (m[1] === undefined || m[1] === m[2]) && !partOfMore) add(m);
  }
  return found;
}

// "They gave you nothing" would be untrue beside a quote like this, even when it is Only claimed.
export const hasProof = (quote: string | null) => quote !== null && proofs(quote).length > 0;

const SMALL_WORDS = new Set(
  "a an and are as at be been but by can could do does for from get had has have i if in into is it its make me my new of on or our please so that the their them then there they this to too up us want was we were when where which with would you your should must need needs able add added put set let sure page site website app create write give provide include keep not no all any each every one than least under over about his her he she him who".split(" "),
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

// A short item often shares one word with its proof: "Email me my prescription" and "Your
// prescription is attached: prescription-may.pdf". One word is enough when it is a fair part of
// the item, nothing else on the list has it, and no other item fits the passage as well.
function isOnlyAbout(own: Set<string>, rest: Set<string>[], passage: string): boolean {
  if (rest.length === 0) return false;
  const there = contentWords(passage);
  const mine = [...own].filter((w) => there.has(w));
  if (mine.length / own.size < 0.25 || !mine.some((w) => !rest.some((r) => r.has(w)))) return false;
  return rest.every((r) => [...r].filter((w) => there.has(w)).length < mine.length || [...r].every((w) => own.has(w)));
}

// "Upload it as a draft" asks for a draft, so the word is no sign of unfinished work there.
const STATE_WORDS = /\b(?:draft|missing|broken|blocked|pending|waiting|without|later)\b/gi;
function unfinished(item: string, passage: string): boolean {
  const asked = new Set(item.toLowerCase().match(STATE_WORDS) ?? []);
  return UNFINISHED.test(passage.replace(STATE_WORDS, (w) => (asked.has(w.toLowerCase()) ? " " : w)));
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

// What a link is about. People write "the form is at LINK and the logo is fixed" in endless
// ways, with or without capitals and full stops. In this order: the words right before the
// link, the words right after it, then the nearest earlier words. When a description could sit
// on either side, the link is credited to neither. Some honest replies drop to "Only claimed"
// because of this, which is the safe side.
const SEPARATOR =
  /\.(?!\d)|,(?!\d)|[\n\t!?;|&(+*\u2013\u2014\u2022\u2026\u3002]|\s\/\s|\s-\s|[-=]>|\u2192|\s\d+[.)]\s|\p{Extended_Pictographic}|\b(?:and|but|while|plus|also|then|so|as well as)\b/iu;
const POINTING = new Set(
  "see look here link demo preview view check screenshot photo pic picture example live done ready".split(" ").map(stem),
);
// Words for the paper that proves something. "The cake is ordered, receipt in cake.pdf" is about
// the cake, so these are skipped on the way back to what the sentence is about. Only when the
// file or link names the thing too: "The logo is fixed, file attached: invoice.pdf" proves nothing.
const PAPERS = new Set(
  "receipt letter statement contract signed certificate confirmation report checklist ticket invoice bill notice proof copy document file result log build sheet job reference number attached enclosed itemized itemised think love adore hope read open download"
    .split(" ")
    .map(stem),
);
const ATTACHED = new Set(["attached", "enclosed"].map(stem));
const NEAR = 400;
// A link can be thousands of characters long. Its start is enough to see what it is about.
const PROOF = 300;

const says = (piece: string, skip: Set<string>) => [...contentWords(piece)].some((w) => !skip.has(w));

// "Map and parking | DONE | LINK". The first cell says what the row is about, as long as the
// cells between it and the link only give a status.
function rowTitle(text: string, from: number): string | null {
  const cells = text.slice(text.lastIndexOf("\n", from - 1) + 1, from).replace(/^\s*\|/, "").split("|");
  if (cells.length < 3 || cells.slice(1, -1).some((c) => says(c, POINTING))) return null;
  return cells[0];
}

const sameStart = (a: string, b: string) => a === b || (a.length > 5 && b.length > 5 && a.slice(0, 6) === b.slice(0, 6));

// `own` holds the item's words, `others` the words of everything else on the list. A paper
// somebody asked for by itself is never skipped.
function wordsFor(text: string, from: number, to: number, own: Set<string>, others: Set<string>): string {
  const proof = text.slice(from, Math.min(to, from + PROOF));
  const title = rowTitle(text, from);
  if (title) return `${title} ${proof}`;
  const named = names(proof, own);
  const namesOther = names(proof, others);
  // "The booking page is live and people can pick a day: example.com/book". The link names the item,
  // so the words in between do not matter, unless it names something else on the list as well.
  const useful = (piece: string) =>
    named && others.size > 0
      ? [...contentWords(piece)].some((w) => own.has(w) || (namesOther && others.has(w) && !POINTING.has(w)))
      : says(piece, named ? new Set([...POINTING, ...PAPERS]) : POINTING);
  const before = text.slice(Math.max(0, from - NEAR), from).replace(LINK, "|").split(SEPARATOR).reverse();
  if (useful(before[0])) return `${before[0]} ${proof}`;
  const rest = text.slice(to, to + NEAR).replace(/^["')\]]+/, "");
  const after = rest.split(SEPARATOR)[0];
  if (useful(after)) return `${proof} ${after}`;
  const labelled = rest.replace(/^\s*(?:[-\u2013\u2014]\s|\()/, "").split(SEPARATOR)[0];
  const last = before.findIndex(useful);
  const earlier = last === -1 ? undefined : before.slice(0, last + 1).reverse().join(" ");
  if (useful(labelled)) return earlier ? proof : `${proof} ${labelled}`;
  return `${earlier ?? ""} ${proof}`;
}

// Does the file or link itself name one of these words?
const names = (proof: string, words: Set<string>) =>
  [...contentWords(proof)].some((w) => !POINTING.has(w) && !PAPERS.has(w) && [...words].some((o) => sameStart(o, w)));

// "The gate is fixed, here is the old one: old-gate.jpg". About the thing, but no proof of the work.
const NO_PROOF = /\b(?:old|previous|original|mock-?ups?|maps?|plans?|directions|instructions|templates?|modell?ed on|based on|inspired by|similar to|guides?|before(?!\W+(?:and\W+)?after))\b/gi;

// Looks only at the words right before the proof and at its name. If another item fits those
// better, the proof is for that one: "The roof is repaired, invoice attached: roof-invoice.pdf".
function nearerToAnother(text: string, from: number, to: number, item: string, own: Set<string>, rest: Set<string>[]): boolean {
  const lead = text.slice(Math.max(0, from - NEAR), from).replace(LINK, "|").split(SEPARATOR).at(-1)!;
  const name = text.slice(from, Math.min(to, from + PROOF));
  const asked = item.toLowerCase();
  const doubt = `${lead} ${name.replace(/https?:\/\/[^\s/]+/gi, " ").replace(/[-_/.]/g, " ")}`.match(NO_PROOF) ?? [];
  if (doubt.some((w) => !asked.includes(w.toLowerCase()))) return true;
  const there = contentWords(`${lead} ${name}`);
  const before = contentWords(lead);
  const count = (words: Set<string>) => [...words].filter((w) => there.has(w)).length;
  const mine = count(own);
  const namedBefore = [...own].some((w) => before.has(w));
  return rest.some((words) => {
    const theirs = count(words);
    if (theirs > mine) return true;
    // Both fit, and a paper stands right before the proof: "dog walked, receipt attached:
    // dog-receipt.pdf" may be the receipt for the dog food.
    return theirs > 0 && theirs === mine && !namedBefore && [...before].some((w) => PAPERS.has(w) && !ATTACHED.has(w) && !own.has(w));
  });
}

// "The bus is booked and the juniors are registered, bus-ticket.pdf" proves the bus only. A proof
// that is just tacked on after two different items counts for the one it names. When it names
// neither, nobody can tell, so it counts for neither.
function belongsElsewhere(text: string, from: number, to: number, own: Set<string>, others: Set<string>): boolean {
  if (names(text.slice(from, Math.min(to, from + PROOF)), own)) return false;
  const lead = text.slice(Math.max(0, from - NEAR), from).replace(LINK, "|").split(/[|\n]/).at(-1)!;
  // "Tickets are on sale at LINK" says it outright. Only a proof set off by a sign is in doubt.
  if (!/(?:[:,(]|[-\u2013\u2014])\s*$/.test(lead)) return false;
  return lead.split(SEPARATOR).some((piece) => {
    const words = [...contentWords(piece)].filter((w) => !POINTING.has(w) && !PAPERS.has(w));
    return words.some((w) => others.has(w)) && !words.some((w) => own.has(w));
  });
}

export function judge(item: string, finding: Finding | undefined, from: string | Prepared, list: string[] = []): Verdict {
  const prepared = typeof from === "string" ? prepare(from) : from;
  const own = contentWords(item);
  const rest = list.filter((other) => other !== item).map(contentWords);
  const others = new Set(rest.flatMap((words) => [...words]).filter((w) => !own.has(w)));
  const evidence = passageFor(finding?.evidenceQuote, prepared);
  const claim = passageFor(finding?.claimQuote, prepared);

  for (const passage of [evidence, claim]) {
    if (!passage || finding?.saysDone !== true || unfinished(item, passage.context)) continue;
    // Only the sentence that holds the link counts. Otherwise a quote that runs over several
    // sentences could borrow the words from one and the link from another.
    for (const part of passage.parts) {
      const context = contextOf(prepared.reply, [part]);
      const heading = part.heading ? `${part.heading}\n` : "";
      const text = heading + prepared.reply.slice(part.start, part.end);
      const shift = heading.length - part.start;
      const near = part.proofs
        .filter((p) => p.from < passage.to && p.to > passage.from)
        .slice(0, MAX_LINKS)
        .filter((p) => !belongsElsewhere(text, p.from + shift, p.to + shift, own, others))
        .filter((p) => !nearerToAnother(text, p.from + shift, p.to + shift, item, own, rest))
        .map((p) => {
          const words = wordsFor(text, p.from + shift, p.to + shift, own, others);
          // A file is often named after the whole job, as in "Here is the sketch: cake-sketch.jpg".
          return { words, without: words.replace(text.slice(p.from + shift, p.to + shift), " ") };
        });
      const fits = ({ words, without }: { words: string; without: string }) =>
        isAbout(item, words) ||
        (passage === evidence && (isOnlyAbout(own, rest, words) || isOnlyAbout(own, rest, without)));
      if (near.some(fits)) return { label: "Shown", quote: context };
    }
  }

  const said = [claim, evidence].find((p) => p && !(BLANKET.test(p.context) && !sharesAWord(item, p.context)));
  if (!said) return { label: "Not mentioned", quote: null };
  if (said.parts.some((part) => part.testsMissing)) return { label: "Not finished", quote: said.context };
  // The model's word is enough here. People say "not done" in too many ways for a list of words:
  // "ready once you approve", "it comes to $4,350". Calling that "Only claimed" would put a
  // promise in their mouth that they never made.
  if (finding?.saysDone === false) return { label: "Not finished", quote: said.context };
  // "It is done. You can see it here: LINK". Keep the second sentence too, so the page never says
  // they gave nothing. Only when that sentence is not about something else on the list.
  const gave =
    evidence &&
    said !== evidence &&
    hasProof(evidence.context) &&
    !hasProof(said.context) &&
    (rest.length > 0
      ? ![...contentWords(evidence.context)].some((w) => others.has(w))
      : !says(evidence.context.replace(LINK, " ").replace(FILE, " "), new Set([...POINTING, ...PAPERS])));
  return { label: "Only claimed", quote: gave ? `${said.context}\n${evidence.context}` : said.context };
}

export type ReportStatus = "done" | "partly_done" | "not_done";

// For an AI that reports its own work. It names the status; these rules pick the label.
export function judgeReport(status: ReportStatus, evidence: string, note: string): Verdict {
  const quote = evidence.trim() || null;
  if (status !== "done") return { label: "Not finished", quote };
  const usable = proofs(evidence).length > 0 && !UNFINISHED.test(`${evidence} ${note}`);
  return { label: usable ? "Shown" : "Only claimed", quote };
}
