export const LIMITS = {
  text: 12_000,
  // A letter costs about a quarter of a token, but some scripts cost three for one character.
  // Bytes keep the price of the largest check down whatever it is written in.
  textBytes: 24_000,
  evidence: 1_000,
  note: 500,
  repliesPerCheck: 5,
  reportsPerCheck: 300,
};
