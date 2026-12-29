import assert from "node:assert/strict";
import { test } from "node:test";
import { takeOne } from "../lib/cap.ts";
import { judge, type Finding } from "../lib/labels.ts";

const labelFor = (f: Finding | undefined, text: string) => judge(f, text).label;
const reply = "The form is live at https://example.com/contact. The logo links home. 12 tests passed.";

test("a link copied from the reply is Shown", () => {
  assert.equal(
    labelFor({ id: 1, claimQuote: null, evidenceQuote: "live at https://example.com/contact" }, reply),
    "Shown",
  );
});

test("a test result with a count is Shown", () => {
  assert.equal(labelFor({ id: 1, claimQuote: null, evidenceQuote: "12 tests passed" }, reply), "Shown");
});

test("a claim with nothing to look at is Only claimed", () => {
  assert.equal(
    labelFor({ id: 1, claimQuote: "The logo links home.", evidenceQuote: null }, reply),
    "Only claimed",
  );
});

test("evidence the model invented is never Shown", () => {
  const evidenceQuote = "https://example.com/fake";
  assert.equal(labelFor({ id: 1, claimQuote: "The logo links home.", evidenceQuote }, reply), "Only claimed");
  assert.equal(labelFor({ id: 1, claimQuote: null, evidenceQuote }, reply), "Not mentioned");
});

test("plain words offered as evidence are only a claim", () => {
  assert.equal(
    labelFor({ id: 1, claimQuote: null, evidenceQuote: "The logo links home." }, reply),
    "Only claimed",
  );
});

test("no finding, or empty quotes, is Not mentioned", () => {
  assert.equal(labelFor(undefined, reply), "Not mentioned");
  assert.equal(labelFor({ id: 1, claimQuote: "", evidenceQuote: " " }, reply), "Not mentioned");
});

test("a quote that is not in the reply is never displayed", () => {
  const found = { id: 1, claimQuote: "Make the logo link home", evidenceQuote: "The logo links home." };
  assert.deepEqual(judge(found, reply), { label: "Only claimed", quote: "The logo links home." });
});

test("the daily cap stops at 40 and resets the next day", () => {
  const day1 = new Date("2027-01-01T10:00:00Z");
  for (let i = 0; i < 40; i++) assert.equal(takeOne(day1), true);
  assert.equal(takeOne(day1), false);
  assert.equal(takeOne(new Date("2027-01-02T00:00:00Z")), true);
});
