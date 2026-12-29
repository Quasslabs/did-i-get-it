// The model only points at passages. This file decides the label, so a
// persuasive reply cannot talk its way to "Shown".

export type Label = "Shown" | "Only claimed" | "Not mentioned";

export type Finding = {
  id: number;
  claimQuote: string | null;
  evidenceQuote: string | null;
};

const squash = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

export function appearsIn(quote: string | null, reply: string): boolean {
  if (!quote) return false;
  const q = squash(quote);
  return q.length > 0 && squash(reply).includes(q);
}

// Something a person can open or read: a link, a picture file, or a test result with numbers.
const EVIDENCE = [
  /https?:\/\/\S+/i,
  /\b[\w-]+\.(png|jpe?g|gif|webp|pdf|mp4)\b/i,
  /\b\d+\s+(?:tests?\s+)?(?:passed|passing|failed)\b/i,
];

// The quote returned is always one that really is in the reply.
export function judge(
  finding: Finding | undefined,
  reply: string,
): { label: Label; quote: string | null } {
  const evidence = appearsIn(finding?.evidenceQuote ?? null, reply) ? finding!.evidenceQuote : null;
  const claim = appearsIn(finding?.claimQuote ?? null, reply) ? finding!.claimQuote : null;
  if (evidence && EVIDENCE.some((p) => p.test(evidence))) return { label: "Shown", quote: evidence };
  if (claim ?? evidence) return { label: "Only claimed", quote: claim ?? evidence };
  return { label: "Not mentioned", quote: null };
}
