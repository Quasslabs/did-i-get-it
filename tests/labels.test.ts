import assert from "node:assert/strict";
import { test } from "node:test";
import { judge } from "../lib/labels.ts";

const reply =
  "The form is live at https://example.com/contact. The logo links home. 12 tests passed. I\u2019ve updated the footer.";
const see = (evidenceQuote: string | null, claimQuote: string | null = null, text = reply) =>
  judge({ id: 1, claimQuote, evidenceQuote }, text);

test("a link, a picture and a passing test count are Shown", () => {
  assert.equal(see("live at https://example.com/contact").label, "Shown");
  assert.equal(see("12 tests passed").label, "Shown");
  assert.equal(see("see before-after.png", null, "It is done, see before-after.png").label, "Shown");
  assert.equal(see("12/12 tests pass", null, "Now 12/12 tests pass.").label, "Shown");
});

test("a claim with nothing to look at is Only claimed", () => {
  assert.deepEqual(see(null, "logo links home"), { label: "Only claimed", quote: "The logo links home." });
  assert.equal(see("The logo links home.").label, "Only claimed");
});

test("evidence the model invented is never Shown or displayed", () => {
  assert.deepEqual(see("https://example.com/fake"), { label: "Not mentioned", quote: null });
  assert.deepEqual(see("https://example.com/fake", "The logo links home."), {
    label: "Only claimed",
    quote: "The logo links home.",
  });
  assert.equal(see("The logo links home.", "Make the logo link home").quote, "The logo links home.");
});

test("failing, empty, planned and unusable evidence is never Shown", () => {
  for (const text of [
    "12 tests failed.",
    "0 tests passed.",
    "3/12 tests pass.",
    "12 tests passed, 2 failed.",
    "I will move it from prices.pdf later.",
    "The page at https://example.com/book is not ready.",
    "You can see it at https://x",
    "You can see it at https://)",
  ]) {
    assert.notEqual(see(text, null, text).label, "Shown", text);
  }
});

test("the passage is copied from the reply, with the whole link", () => {
  const text = "Look: https://example.com/Abc-book is up. Bye.";
  assert.equal(see("HTTPS://EXAMPLE.COM/ABC", null, text).quote, "Look: https://example.com/Abc-book is up.");
  assert.equal(see("https://example.com/Ab", null, text).label, "Not mentioned");
});

test("a negated claim is displayed with its negation", () => {
  const text = "Hello. I do not think the contact form is done yet. Bye.";
  assert.equal(see(null, "contact form is done", text).quote, "I do not think the contact form is done yet.");
});

test("scraps, blanks and missing findings are Not mentioned", () => {
  assert.equal(judge(undefined, reply).label, "Not mentioned");
  assert.equal(judge({ id: 1 }, reply).label, "Not mentioned");
  assert.equal(see(" ", "").label, "Not mentioned");
  assert.equal(see(null, "a").label, "Not mentioned");
});

test("curly and straight apostrophes match", () => {
  assert.equal(see(null, "I've updated the footer").label, "Only claimed");
});
