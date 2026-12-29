import assert from "node:assert/strict";
import { test } from "node:test";
import { runCheck, type CheckResult, type Send } from "../lib/check.ts";
import { sampleRunner } from "../lib/sample-runs.ts";

const answer = (input: unknown) => ({
  usage: { inputTokens: 10, outputTokens: 5 },
  output: { message: { content: [{ toolUse: { input } }] } },
});

function model(...answers: unknown[]) {
  const seen: string[] = [];
  const send = (async (command: { input: { messages: { content: { text: string }[] }[] } }) => {
    seen.push(command.input.messages[0].content[0].text);
    return answers.shift();
  }) as unknown as Send;
  return { send, seen };
}

test("the list is made before the reply is seen, and unanswered items stay on it", async () => {
  const m = model(answer({ items: ["Add a form", "Fix the footer"] }), answer({ findings: [] }));
  const out = await runCheck("Add a form, fix the footer", "SECRET-REPLY", m.send);
  assert.equal(m.seen[0].includes("SECRET-REPLY"), false);
  assert.equal(m.seen[1].includes("SECRET-REPLY"), true);
  assert.deepEqual(out.items.map((i) => i.label), ["Not mentioned", "Not mentioned"]);
  assert.deepEqual(out.usage, { inputTokens: 20, outputTokens: 10 });
});

test("untidy findings do not lose the check, and a blank duplicate does not erase a claim", async () => {
  const m = model(
    answer({ items: ["Add a form"] }),
    answer({ findings: [{ id: "1", claimQuote: "The form is done" }, { nonsense: true }, { id: 1 }] }),
  );
  const out = await runCheck("Add a form", "The form is done.", m.send);
  assert.equal(out.items[0].label, "Only claimed");
});

test("an empty list stops after one call, and no list is an error", async () => {
  const m = model(answer({ items: [] }));
  const out = await runCheck("hello", "hi", m.send);
  assert.equal(out.calls, 1);
  assert.deepEqual(out.items, []);
  await assert.rejects(runCheck("a", "b", model({ stopReason: "max_tokens" }).send), /did not return/);
});

test("a burst of calls runs the model once, and a day stops at 40 runs", async () => {
  let runs = 0;
  const run = sampleRunner(async () => {
    runs += 1;
    return { items: [] } as unknown as CheckResult;
  });
  const start = Date.parse("2027-01-01T00:00:00Z");
  await Promise.all(Array.from({ length: 50 }, () => run("short", start)));
  assert.equal(runs, 1);
  for (let i = 1; i < 60; i++) await run("short", start + i * 11 * 60_000);
  assert.equal(runs, 40);
  assert.notEqual(await run("short", start + 86_400_000), null);
});

test("a failed run is not retried straight away", async () => {
  let runs = 0;
  const run = sampleRunner(async () => {
    runs += 1;
    throw new Error("down");
  });
  await assert.rejects(run("long", 0));
  await assert.rejects(run("long", 1000));
  assert.equal(runs, 1);
});
