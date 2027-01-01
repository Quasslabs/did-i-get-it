import assert from "node:assert/strict";
import { test } from "node:test";
import { NotEnglishError, TooMuchError } from "../lib/model.ts";
import { checksToPromise, createService, otherAlphabet, settingsFromEnv } from "../lib/service.ts";
import { setup } from "./helpers.ts";

const status = (code: number) => (error: unknown) => (error as { status?: number }).status === code;
const SEEN = { label: "Not mentioned", quote: null, note: null };
const REPLY = "The contact form is live at https://example.com/contact. The logo links to the home page.";
const FINDINGS = [
  { id: 1, saysDone: true, evidenceQuote: "live at https://example.com/contact" },
  { id: 2, saysDone: true, claimQuote: "The logo links to the home page." },
];

test("paste flow: request, reply, labels, follow-ups and the update line", async () => {
  const { service } = await setup({ findings: FINDINGS });
  const { key } = await service.startForPerson("Please do three things", "1.1.1.1");
  const before = await service.read(key);
  assert.equal(before.update, "You asked for 3 things. No reply has been read yet.");
  const after = await service.pasteReply(key, REPLY, "1.1.1.1");
  assert.deepEqual(after.items.map((i) => i.label), ["Shown", "Only claimed", "Not mentioned"]);
  assert.equal(after.items[0].ask, null);
  assert.match(after.items[2].ask ?? "", /did not see anything about this: "Change the phone number"/);
  assert.equal(
    after.update,
    "You asked for 3 things. 1 has something to look at, 1 is only claimed and 1 was not mentioned.",
  );
  assert.equal(after.request, "Please do three things");
});

test("a later reply adds to the first one and never takes a label away", async () => {
  const { service, plan } = await setup({ findings: FINDINGS });
  const { key } = await service.startForPerson("x", "v");
  await service.pasteReply(key, REPLY, "v");
  plan.findings = [
    { id: 1, saysDone: true, claimQuote: "The contact form is done." },
    { id: 3, saysDone: false, claimQuote: "The phone number is not changed yet." },
  ];
  const after = await service.pasteReply(key, "The contact form is done. The phone number is not changed yet.", "v");
  assert.deepEqual(after.items.map((i) => i.label), ["Shown", "Only claimed", "Not finished"]);
  assert.match(after.reply ?? "", /The logo links[\s\S]*\[Later reply\][\s\S]*phone number/);
});

test("PR 1 item 8: a bad duplicate finding cannot hide a good one, in either order", async () => {
  const good = FINDINGS[0];
  const bad = { id: 1, claimQuote: "", evidenceQuote: "https://example.com/invented" };
  for (const findings of [[bad, good], [good, bad]]) {
    const { service } = await setup({ findings });
    const { key } = await service.startForPerson("x", "v");
    assert.equal((await service.pasteReply(key, REPLY, "v")).items[0].label, "Shown");
  }
});

test("PR 1 item 6: the daily total is in the database and is taken before the model is called", async () => {
  const { service, calls, db } = await setup({ checksPerDay: 5, checksPerVisitor: 100 });
  const all = await Promise.allSettled(Array.from({ length: 12 }, (_, i) => service.startForPerson("x", `v${i}`)));
  // Five checks a day is ten readings: a request and a reply for each.
  assert.equal(all.filter((r) => r.status === "fulfilled").length, 10);
  assert.equal(calls.list, 10);
  const [row] = await db.query("select used from public.usage where who = 'total'");
  assert.equal(row.used, 10);
  await db.query("update public.usage set day = day - 1");
  await service.startForPerson("x", "v");
  assert.equal(calls.list, 11);
});

test("one visitor cannot use up everyone's checks, and is not stored by address", async () => {
  const { service, calls, db } = await setup({ checksPerVisitor: 1 });
  await service.startForPerson("x", "9.9.9.9");
  await service.startForPerson("x", "9.9.9.9");
  await assert.rejects(service.startForPerson("x", "9.9.9.9"), status(429));
  assert.equal(calls.list, 2);
  assert.equal((await db.query("select used from public.usage where who = 'total'"))[0].used, 2);
  await service.startForPerson("x", "8.8.8.8");
  assert.equal(JSON.stringify(await db.query("select * from public.usage")).includes("9.9.9.9"), false);
});

test("a failed model call still counts, so errors cannot be used to spend more", async () => {
  const { service, plan, calls } = await setup({ checksPerDay: 1 });
  plan.fail = true;
  await assert.rejects(service.startForPerson("x", "v"), status(502));
  await assert.rejects(service.startForPerson("x", "v"), status(502));
  await assert.rejects(service.startForPerson("x", "v"), status(429));
  assert.equal(calls.list, 2);
});

test("review M1: every reply counts, whatever day the check was started", async () => {
  const { service, calls, db, settings } = await setup();
  const { key } = await service.startForPerson("x", "v");
  const total = async () => (await db.query("select used from public.usage where who = 'total'"))[0].used;
  await service.pasteReply(key, "r", "v");
  assert.equal(await total(), 2);
  await db.query("update public.usage set day = day - 1");
  settings.checksPerDay = 0;
  await assert.rejects(service.pasteReply(key, "r", "v"), status(429));
  assert.equal(calls.match, 1);
});

test("review L3: a check reads five replies, and a refused one is not counted", async () => {
  const { service, calls, settings } = await setup();
  const { key } = await service.startForPerson("x", "v");
  settings.checksPerVisitor = 0;
  for (let i = 0; i < 6; i++) await assert.rejects(service.pasteReply(key, "r", "v"), status(429));
  settings.checksPerVisitor = 20;
  for (let i = 0; i < 5; i++) await service.pasteReply(key, "r", "v");
  await assert.rejects(service.pasteReply(key, "r", "v"), /5 replies/);
  assert.equal(calls.match, 5);
});

test("review L2: a tick is refused when the item changed after the person saw it", async () => {
  const { service } = await setup();
  const { key } = await service.startForPerson("x", "v");
  const { keys, items } = await service.read(key);
  await service.report(keys!.agent, { item: 1, status: "done", evidence: "https://example.com/new" });
  await assert.rejects(service.setChecked(key, 1, true, items[0]), status(409));
  await assert.rejects(service.setChecked(key, 1, true), status(400));
  const now = (await service.read(key)).items[0];
  assert.equal((await service.setChecked(key, 1, true, now)).items[0].checked, true);
});

test("review L5: one check takes a limited number of reports", async () => {
  const { service, db } = await setup();
  const { key } = await service.startForAgent("x", "v");
  await db.query("update public.checks set reports = 299");
  await service.report(key, { item: 1, status: "done" });
  await assert.rejects(service.report(key, { item: 1, status: "done" }), status(429));
});

test("review M6: a model error is logged by name only", async () => {
  const { db } = await setup();
  const lines: unknown[][] = [];
  const original = console.error;
  console.error = (...args) => lines.push(args);
  const bad = { listItems: async () => JSON.parse("Sam PASSWORD hunter2"), matchReply: async () => [] };
  const service = createService(db, bad, () => ({ pasting: true, checksPerDay: 9, checksPerVisitor: 9 }));
  await assert.rejects(service.startForPerson("x", "v"), status(502));
  console.error = original;
  assert.deepEqual(lines, [["model call failed", "SyntaxError", undefined]]);
});

test("only the person's key can tick an item, add a reply or delete", async () => {
  const { service } = await setup({ findings: FINDINGS });
  const { key } = await service.startForPerson("x", "v");
  const { keys } = await service.read(key);
  for (const other of [keys!.agent, keys!.view]) {
    await assert.rejects(service.setChecked(other, 1, true, SEEN), status(403));
    await assert.rejects(service.pasteReply(other, "r", "v"), status(403));
    await assert.rejects(service.remove(other), status(403));
    const seen = await service.read(other);
    assert.equal(seen.keys, undefined);
    assert.equal(seen.canCheck, false);
    assert.equal(JSON.stringify(seen).includes(key), false);
  }
  await assert.rejects(service.report(keys!.view, { item: 1, status: "done" }), status(403));
  await assert.rejects(service.report(key, { item: 1, status: "done" }), status(403));
  const ticked = await service.setChecked(key, 1, true, SEEN);
  assert.equal(ticked.items[0].checked, true);
  assert.equal((await service.setChecked(key, 1, false, SEEN)).items[0].checked, false);
});

test("a check started by an AI gives out no key that can tick an item", async () => {
  const { service } = await setup();
  const started = await service.startForAgent("x", "v");
  assert.match(started.key, /^a_/);
  assert.match(started.view, /^v_/);
  assert.doesNotMatch(JSON.stringify(started), /"p_/);
  assert.equal((await service.read(started.view)).startedBy, "ai");
  await assert.rejects(service.setChecked(started.key, 1, true, SEEN), status(403));
  await assert.rejects(service.setChecked(started.view, 1, true, SEEN), status(403));
});

test("a shared link can never delete, whoever started the check", async () => {
  const { service, db } = await setup();
  const left = async () => (await db.query("select count(*)::int as n from public.checks"))[0].n;

  const ai = await service.startForAgent("x", "v");
  await assert.rejects(service.remove(ai.view), /Only the AI that started this check/);
  assert.equal((await service.read(ai.view)).canDelete, false);
  assert.equal(await left(), 1);
  assert.equal((await service.read(ai.key)).canDelete, true);
  await service.remove(ai.key);
  assert.equal(await left(), 0);
  await assert.rejects(service.read(ai.view), status(404));

  const { key } = await service.startForPerson("x", "v");
  const { agent, view } = (await service.read(key)).keys!;
  for (const other of [agent, view]) {
    await assert.rejects(service.remove(other), /Only the person who started this check/);
    assert.equal((await service.read(other)).canDelete, false);
  }
  assert.equal(await left(), 1);
  assert.equal((await service.read(key)).canDelete, true);
});

test("deleting one check leaves every other check alone", async () => {
  const { service } = await setup();
  const one = await service.startForAgent("first", "v");
  const two = await service.startForAgent("second", "v");
  await service.remove(one.key);
  assert.equal((await service.read(two.key)).request, "second");
  assert.equal((await service.read(two.key)).items.length, 3);
});

test("reports: labels come from our rules, ticked items are locked, and finishing closes it", async () => {
  const { service, plan } = await setup();
  const { key } = await service.startForPerson("x", "v");
  const { agent, view } = (await service.read(key)).keys!;
  assert.equal((await service.report(agent, { item: 1, status: "done" })).label, "Only claimed");
  assert.equal((await service.report(agent, { item: 1, status: "done", evidence: "https://example.com/c" })).label, "Shown");
  await service.setChecked(key, 2, true, SEEN);
  await assert.rejects(service.report(agent, { item: 2, status: "not_done" }), status(409));
  await assert.rejects(service.report(agent, { item: 99, status: "done" }), status(404));
  plan.findings = [{ id: 1, saysDone: true, claimQuote: "The contact form is done." }];
  assert.equal((await service.pasteReply(key, "The contact form is done.", "v")).items[0].source, "ai");
  const done = await service.finish(agent);
  assert.equal(done.view, view);
  assert.equal(done.state.items[2].label, "Not mentioned");
  await assert.rejects(service.report(agent, { item: 3, status: "done" }), status(409));
});

test("30 days: an old check cannot be read, and the next new check erases it", async () => {
  const { service, db } = await setup();
  const { key } = await service.startForPerson("private words", "v");
  const [{ days }] = await db.query("select extract(day from expires_at - created_at)::int as days from public.checks");
  assert.equal(days, 30);
  await db.query("update public.checks set expires_at = now() - interval '1 second'");
  await assert.rejects(service.read(key), status(404));
  await service.startForPerson("new", "v");
  assert.equal((await db.query("select count(*)::int as n from public.checks"))[0].n, 1);
  assert.equal((await db.query("select count(distinct check_id)::int as n from public.items"))[0].n, 1);
});

test("delete removes the text and its items", async () => {
  const { service, db } = await setup();
  const { key } = await service.startForPerson("private words", "v");
  await service.remove(key);
  assert.equal((await db.query("select * from public.checks")).length, 0);
  assert.equal((await db.query("select * from public.items")).length, 0);
});

test("keys are not stored, and guesses are refused", async () => {
  const { service, db } = await setup();
  const { key } = await service.startForPerson("x", "v");
  const { keys } = await service.read(key);
  const stored = JSON.stringify(await db.query("select * from public.checks"));
  for (const k of [key, keys!.agent!, keys!.view]) assert.equal(stored.includes(k), false);
  for (const bad of [undefined, "", "p_x", key.replace("p_", "a_"), key.replace("p_", "v_"), `${key}'--`]) {
    await assert.rejects(service.read(bad), status(404));
  }
});

test("pasting off stops every way in, before the database or the model", async () => {
  const { service, settings, calls, db } = await setup();
  const { key } = await service.startForPerson("x", "v");
  const agent = (await service.read(key)).keys!.agent;
  settings.pasting = false;
  await assert.rejects(service.startForPerson("x", "v"), status(503));
  await assert.rejects(service.startForAgent("x", "v"), status(503));
  await assert.rejects(service.pasteReply(key, "x", "v"), status(503));
  await assert.rejects(service.report(agent, { item: 1, status: "done" }), status(503));
  assert.deepEqual(calls, { list: 1, match: 0 });
  assert.equal((await db.query("select used from public.usage where who = 'total'"))[0].used, 1);
});

test("empty and oversized text is refused before anything is spent", async () => {
  const { service, calls } = await setup();
  await assert.rejects(service.startForPerson("  ", "v"), status(400));
  await assert.rejects(service.startForPerson({ a: 1 }, "v"), status(400));
  await assert.rejects(service.startForPerson("x".repeat(12_001), "v"), status(413));
  assert.equal(calls.list, 0);
});

test("settings: pasting is off unless it is exactly on, and an unreadable limit means none", () => {
  assert.deepEqual(settingsFromEnv({}), { pasting: false, checksPerDay: 200, checksPerVisitor: 10 });
  assert.equal(settingsFromEnv({ PASTING: "true" }).pasting, false);
  assert.equal(settingsFromEnv({ PASTING: "on", CHECKS_PER_DAY: "0" }).checksPerDay, 0);
  assert.equal(settingsFromEnv({ CHECKS_PER_DAY: "50/day" }).checksPerDay, 0);
});

test("the public data API can reach none of the tables", async () => {
  const { db } = await setup();
  const rows = await db.query(
    "select relname, relrowsecurity, relacl from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'",
  );
  assert.equal(rows.length, 6);
  for (const r of rows) assert.deepEqual([r.relrowsecurity, r.relacl], [true, null], String(r.relname));
  assert.equal((await db.query("select * from pg_policies where schemaname = 'public'")).length, 0);
});

test("second review M7: a shared copy never says 'you' about somebody else's tick", async () => {
  const { service } = await setup();
  const { key } = await service.startForPerson("x", "v");
  await service.setChecked(key, 1, true, SEEN);
  const { keys, update } = await service.read(key);
  assert.match(update, /You checked 1 yourself/);
  for (const other of [keys!.view, keys!.agent]) {
    const shared = (await service.read(other)).update;
    assert.match(shared, /1 was ticked by hand/);
    assert.doesNotMatch(shared, /you checked/i);
  }
});

test("cost: text that is small in characters but large in tokens is refused or cleaned first", async () => {
  const { service, calls, db } = await setup();
  await assert.rejects(service.startForPerson("\ua000".repeat(12_000), "v"), status(413));
  await assert.rejects(service.startForPerson("\u0001".repeat(12_000), "v"), status(400));
  await assert.rejects(service.startForPerson("\ud800".repeat(12_000), "v"), status(413));
  await assert.rejects(service.startForPerson("\ufdfa".repeat(8000), "v"), status(413));
  await assert.rejects(service.startForPerson("'\"\ua000".repeat(4000), "v"), status(413));
  assert.equal(calls.list, 0);
  await service.startForPerson("Add\u0001 a form\r\n\tand a map\vand a logo\rand a caf\u00e9 menu", "v");
  assert.equal(
    (await db.query("select request from public.checks"))[0].request,
    "Add a form\n\tand a map\nand a logo\nand a caf\u00e9 menu",
  );
});

test("a request that is too big to list says so, and does not ask people to try again", async () => {
  const { db } = await setup();
  const full = { listItems: async () => { throw new TooMuchError("x"); }, matchReply: async () => [] };
  const service = createService(db, full, () => ({ pasting: true, checksPerDay: 9, checksPerVisitor: 9 }));
  await assert.rejects(service.startForPerson("x", "v"), (e: { status?: number; message?: string }) =>
    e.status === 422 && /asks for more things/.test(e.message ?? ""));
  const list = { listItems: async () => [{ text: "Add a form", howToCheck: "Look." }], matchReply: full.listItems };
  const other = createService(db, list, () => ({ pasting: true, checksPerDay: 9, checksPerVisitor: 9 }));
  const { key } = await other.startForPerson("x", "v");
  await assert.rejects(other.pasteReply(key, "x", "v"), /Paste it in two parts/);
});

test("the limit is 10 whole checks a day for one visitor: 10 requests and 10 replies, and no more", async () => {
  const { service, settings, calls } = await setup(settingsFromEnv({ PASTING: "on" }));
  assert.equal(settings.checksPerVisitor, 10);
  for (let i = 0; i < 10; i++) {
    const { key } = await service.startForPerson("Add a form", "1.1.1.1");
    await service.pasteReply(key, "The form is done.", "1.1.1.1");
  }
  await assert.rejects(service.startForPerson("Add a form", "1.1.1.1"), status(429));
  await assert.rejects(service.startForAgent("Add a form", "1.1.1.1"), status(429));
  assert.deepEqual(calls, { list: 10, match: 10 });
  await service.startForPerson("Add a form", "2.2.2.2");
});

test("the limit message gives the number and the time it starts again", async () => {
  const { service } = await setup({ checksPerVisitor: 0 });
  await assert.rejects(service.startForPerson("Add a form", "v"), (e: { message: string; resetsAt?: string }) => {
    assert.match(e.message, /has used its 0 free checks for today\. New ones start at midnight UTC\./);
    const reset = new Date(e.resetsAt!);
    assert.equal(e.resetsAt!.slice(10), "T00:00:00.000Z");
    const wait = reset.getTime() - Date.now();
    assert.ok(wait > 0 && wait <= 86_400_000);
    return true;
  });
  const { service: full } = await setup({ checksPerDay: 0 });
  await assert.rejects(full.startForPerson("Add a form", "v"), /for everyone are used up/);
});

test("another alphabet is refused before anything is spent, for a request and for a reply", async () => {
  const { service, calls, db } = await setup();
  const chinese = "\u8bf7\u628a\u65b0\u7684\u6807\u5fd7\u653e\u5728\u9875\u7709 https://example.com/a-long-english-looking-address";
  await assert.rejects(service.startForPerson(chinese, "v"), /English text only/);
  await assert.rejects(service.startForAgent(chinese, "v"), /English text only/);
  assert.equal(calls.list, 0);
  assert.equal((await db.query("select * from public.usage")).length, 0);
  const { key } = await service.startForPerson("Add a form", "v");
  await assert.rejects(service.pasteReply(key, chinese, "v"), /could not compare that reply/);
  assert.equal(calls.match, 0);
  assert.equal((await service.pasteReply(key, "The form is done.", "v")).items.length, 3);
  for (const fine of ["Ask Zo\u00eb and Bj\u00f6rn for the r\u00e9sum\u00e9", "Add the \u5bff\u53f8 menu to the page", "12345", "\ud83d\udc4d",
    "\ud835\udc00\ud835\udc1d\ud835\udc1d \ud835\udc1a \ud835\udc1f\ud835\udc28\ud835\udc2b\ud835\udc26",
    "Please translate this into English and add it to the menu:\n\u672c\u65e5\u306e\u304a\u3059\u3059\u3081\u306f\u713c\u304d\u9b5a\u5b9a\u98df\u3067\u3059\u3002\u3054\u98ef\u3068\u5473\u564c\u6c41\u304c\u4ed8\u304d\u307e\u3059\u3002\u5927\u76db\u308a\u306f\u4e94\u5341\u5186\u5897\u3057\u3067\u3059\u3002\u5b63\u7bc0\u306e\u91ce\u83dc\u3082\u9078\u3079\u307e\u3059\u3002\u304a\u6301\u3061\u5e30\u308a\u3082\u3067\u304d\u307e\u3059\u3002",
  ]) {
    assert.equal(otherAlphabet(fine), false, fine);
  }
});

test("a language the model reports as not English gets a clear message, never part of a list", async () => {
  const { db } = await setup();
  const no = async () => { throw new NotEnglishError("x"); };
  const on = () => ({ pasting: true, checksPerDay: 9, checksPerVisitor: 9 });
  await assert.rejects(createService(db, { listItems: no, matchReply: no }, on).startForPerson("Hola", "v"), /English text only/);
  assert.equal((await db.query("select * from public.checks")).length, 0);
  const list = async () => [{ text: "Add a form", howToCheck: "Look." }];
  const service = createService(db, { listItems: list, matchReply: no }, on);
  const { key } = await service.startForPerson("Add a form", "v");
  await assert.rejects(service.pasteReply(key, "Hola", "v"), /could not compare that reply/);
  assert.equal((await service.read(key)).reply, null);
});

test("a page never promises more checks than there are", () => {
  assert.equal(checksToPromise(settingsFromEnv({})), 10);
  assert.equal(checksToPromise(settingsFromEnv({ CHECKS_PER_VISITOR: "10", CHECKS_PER_DAY: "3" })), 3);
});
