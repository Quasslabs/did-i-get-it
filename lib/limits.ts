export const LIMITS = {
  text: 12_000,
  // A letter costs about a quarter of a token, but some scripts cost three for one character.
  // Bytes hold it to 1.7 tokens each at worst (measured on Haiku 4.5, 2026-12-29).
  textBytes: 20_000,
  evidence: 1_000,
  note: 500,
  repliesPerCheck: 5,
  reportsPerCheck: 300,
  // Personal AI keys made in one day, by one visitor and by everyone.
  keysPerVisitor: 3,
  keysPerDay: 500,
};
