import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { ANSWER_VERSION } from "../lib/answer-version.ts";
import type { Finding } from "../lib/labels.ts";
import { bedrockModel, type Model } from "../lib/model.ts";
import { createService } from "../lib/service.ts";
import { memoryDb, setup } from "./helpers.ts";

const status = (code: number) => (error: unknown) => (error as { status?: number }).status === code;
const REQUEST = "Hi Sam,\n\nPlease add a contact form, link the logo and change the phone number.";
const REPLY = "The contact form is live at https://example.com/contact.\nThe logo links to the home page.";
// One finding for every item, as the model is asked to give.
const FULL: Finding[] = [
  { id: 1, saysDone: true, claimQuote: null, evidenceQuote: "live at https://example.com/contact" },
  { id: 2, saysDone: true, claimQuote: "The logo links to the home page.", evidenceQuote: null },
  { id: 3, saysDone: null, claimQuote: null, evidenceQuote: null },
];
const OTHER_ITEMS = ["Something else entirely"];

async function versioned() {
  const made = await setup({ findings: FULL });
  made.plan.version = "model-1|rules-1";
  const begin = async (request = REQUEST, visitor = "a") => (await made.service.startForPerson(request, visitor)).key;
  const list = async (key: string) => (await made.service.read(key)).items.map((i) => [i.text, i.howToCheck]);
  const count = async (table: string) => (await made.db.query(`select count(*)::int as n from public.${table}`))[0].n;
  return { ...made, begin, list, count };
}

test("the same request gives the same list, and the model is asked once", async () => {
  const { begin, list, plan, calls, service } = await versioned();
  const first = await begin();
  plan.items = OTHER_ITEMS;
  assert.deepEqual(await list(await begin(REQUEST, "b")), await list(first));
  const ai = await service.startForAgent(REQUEST, "c");
  assert.deepEqual(ai.items.map((i) => i.text), (await list(first)).map(([text]) => text));
  assert.equal(calls.list, 1);
});

test("the same request and reply give the same marks, quotes, tips and messages", async () => {
  const { begin, service, plan, calls } = await versioned();
  const one = await service.pasteReply(await begin(), REPLY, "a");
  plan.findings = [];
  const two = await service.pasteReply(await begin(REQUEST, "b"), REPLY, "b");
  assert.deepEqual(one.items.map((i) => i.label), ["Shown", "Only claimed", "Not mentioned"]);
  assert.deepEqual(two.items, one.items);
  assert.equal(two.update, one.update);
  assert.deepEqual(calls, { list: 1, match: 1 });
});

test("line endings, and spaces at the ends of lines and of the text, make no difference", async () => {
  const { begin, service, calls, db } = await versioned();
  const plain = await service.pasteReply(await begin(), REPLY, "a");
  const messy = (text: string) => `\r\n  ${text.replace(/\n/g, " \t\r\n")}\u00a0\n\n`;
  const other = await service.pasteReply(await begin(messy(REQUEST)), messy(REPLY), "a");
  assert.deepEqual(other.items, plain.items);
  assert.deepEqual([other.request, other.reply], [REQUEST, REPLY]);
  assert.deepEqual(calls, { list: 1, match: 1 });
  assert.equal((await db.query("select distinct request from public.checks")).length, 1);
});

test("any other difference is a different text", async () => {
  const { begin, service, calls } = await versioned();
  const key = await begin();
  const others = [REQUEST.toLowerCase(), REQUEST.replace("add a", "add  a"), REQUEST.replace(".", "!"), REQUEST.replace("\n\n", "\n")];
  for (const other of others) await begin(other);
  assert.equal(calls.list, 1 + others.length);
  await service.pasteReply(key, REPLY, "a");
  await service.pasteReply(key, REPLY.toUpperCase(), "a");
  assert.equal(calls.match, 2);
});

test("the same reply to another list is read again", async () => {
  const { begin, service, plan, calls } = await versioned();
  await service.pasteReply(await begin(), REPLY, "a");
  plan.items = ["Add a contact form", "Paint the fence", "Change the phone number"];
  await service.pasteReply(await begin("Another request"), REPLY, "a");
  assert.equal(calls.match, 2);
});

test("nothing of another check comes along: not its links, ticks, dates, notes or AI reports", async () => {
  const { begin, service, db } = await versioned();
  const first = await begin();
  await service.pasteReply(first, REPLY, "a");
  const { keys } = await service.read(first);
  await service.report(keys!.agent, { item: 3, status: "done", evidence: "https://example.com/private", note: "PRIVATE NOTE" });
  await service.setChecked(first, 1, true, (await service.read(first)).items[0]);
  await service.finish(keys!.agent);
  await db.query("update public.checks set created_at = created_at - interval '9 days', expires_at = expires_at - interval '9 days'");

  const second = await begin(REQUEST, "b");
  const fresh = await service.read(second);
  assert.ok(fresh.items.every((i) => i.label === "Not mentioned" && !i.checked && !i.quote && !i.note && !i.source));
  const read = await service.pasteReply(second, REPLY, "b");
  assert.deepEqual(read.items.map((i) => [i.label, i.checked, i.note]), [
    ["Shown", false, null],
    ["Only claimed", false, null],
    ["Not mentioned", false, null],
  ]);
  const old = await service.read(first);
  assert.equal(read.finished, false);
  for (const date of ["createdAt", "expiresAt"] as const) {
    assert.ok(new Date(read[date]).getTime() - new Date(old[date]).getTime() > 8 * 86_400_000);
  }
  const all = JSON.stringify(read);
  for (const secret of [first, keys!.agent!, keys!.view, "PRIVATE", "example.com/private"]) assert.equal(all.includes(secret), false);
  // Nor does a visitor get any field that says an answer was used before.
  assert.deepEqual(Object.keys(read), Object.keys(old));
});

test("ticking or deleting one check changes no other", async () => {
  const { begin, service } = await versioned();
  const first = await begin();
  const second = await begin();
  const before = await service.pasteReply(first, REPLY, "a");
  const other = await service.pasteReply(second, REPLY, "a");
  await service.setChecked(first, 1, true, before.items[0]);
  assert.deepEqual(await service.read(second), other);
  await service.remove(first);
  assert.deepEqual(await service.read(second), other);
});

test("when the last check with a text is deleted, its answers are gone and the model is asked again", async () => {
  const { begin, service, calls, count, list, plan } = await versioned();
  const first = await begin();
  await service.pasteReply(first, REPLY, "a");
  assert.equal(await count("readings"), 1);
  await service.remove(first);
  assert.deepEqual([await count("checks"), await count("items"), await count("readings")], [0, 0, 0]);
  plan.items = OTHER_ITEMS;
  assert.deepEqual((await list(await begin())).map(([text]) => text), OTHER_ITEMS);
  assert.equal(calls.list, 2);
});

test("an expired check answers nobody, even before it is erased, and erasing it takes its answers", async () => {
  const { begin, service, calls, count, db } = await versioned();
  await service.pasteReply(await begin(), REPLY, "a");
  const open = await begin();
  await db.query("update public.checks set expires_at = now() - interval '1 second' where id = (select min(id) from public.checks)");
  // This check has the same list but has read no reply, so the only saved reading is out of date.
  await service.pasteReply(open, REPLY, "a");
  assert.equal(calls.match, 2);
  assert.equal(await count("readings"), 1);
  await db.query("update public.checks set expires_at = now() - interval '1 second'");
  await begin();
  assert.equal(calls.list, 2);
  assert.equal(await count("readings"), 0);
});

test("another model, or another version of the prompts and rules, never gets an old answer", async () => {
  const { begin, service, plan, calls } = await versioned();
  const first = await begin();
  await service.pasteReply(first, REPLY, "a");
  for (const [i, version] of ["model-2|rules-1", "model-1|rules-2"].entries()) {
    plan.version = version;
    await service.pasteReply(await begin(), REPLY, "a");
    assert.deepEqual(calls, { list: i + 2, match: i + 2 });
  }
  plan.version = "model-3|rules-1";
  // A check keeps its own list, but the reply is read by the model that runs now.
  await service.pasteReply(first, REPLY, "a");
  assert.equal(calls.match, 4);
});

test("the version names the model, and changes with every change to the prompts or the rules", () => {
  assert.equal(bedrockModel(undefined, "some-model").version, `some-model|${ANSWER_VERSION}`);
  // The same check that runs before every deploy build.
  const check = spawnSync(process.execPath, [fileURLToPath(new URL("../lib/check-version.mjs", import.meta.url))]);
  assert.equal(check.status, 0, String(check.stderr));
});

test("rows from before this change, and a model without a version, are never reused", async () => {
  const { begin, service, plan, calls, db } = await versioned();
  await service.pasteReply(await begin(), REPLY, "a");
  await db.query("update public.checks set list_code = null, list_ms = null");
  await db.query("delete from public.readings");
  await service.pasteReply(await begin(), REPLY, "a");
  assert.deepEqual(calls, { list: 2, match: 2 });
  plan.version = undefined;
  for (let i = 0; i < 2; i++) await service.pasteReply(await begin(), REPLY, "a");
  assert.deepEqual(calls, { list: 4, match: 4 });
});

test("a failed answer, an empty list and a reading with a gap are not reused", async () => {
  const { begin, service, plan, calls, count } = await versioned();
  const items = plan.items;
  plan.fail = true;
  await assert.rejects(begin(), status(502));
  plan.fail = false;
  plan.items = [];
  await assert.rejects(begin(), status(422));
  plan.items = items;
  const key = await begin();
  assert.equal(calls.list, 3);
  plan.fail = true;
  await assert.rejects(service.pasteReply(key, REPLY, "a"), status(502));
  plan.fail = false;
  plan.findings = FULL.slice(0, 2);
  assert.equal((await service.pasteReply(key, REPLY, "a")).items[0].label, "Shown");
  assert.equal(await count("readings"), 0);
  plan.findings = FULL;
  await service.pasteReply(await begin(), REPLY, "a");
  assert.equal(calls.match, 3);
  assert.equal(await count("readings"), 1);
});

test("two at the same moment both get the answer that was saved first", async () => {
  const { db } = await memoryDb();
  // Neither of a pair gets an answer until both have asked, and no two answers are alike.
  const pair = () => {
    let asked = 0;
    const both = Promise.withResolvers<void>();
    return async () => {
      const mine = ++asked;
      if (mine === 2) both.resolve();
      await both.promise;
      return mine;
    };
  };
  const [listing, matching] = [pair(), pair()];
  const model: Model = {
    version: "v",
    listItems: async () => [{ text: `Add form ${await listing()}`, howToCheck: "Look." }],
    matchReply: async () => [{ id: 1, saysDone: (await matching()) === 2, claimQuote: "The form is ready" }],
  };
  const service = createService(db, model, () => ({ pasting: true, checksPerDay: 9, checksPerVisitor: 9 }));
  const started = await Promise.all([1, 2].map(() => service.startForPerson("Add form", "v")));
  const [a, b] = await Promise.all(started.map(({ key }) => service.pasteReply(key, "The form is ready", "v")));
  assert.deepEqual(a.items, b.items);
});

test("an answer is saved under a lock, and looked up again after the lock", async () => {
  // The database in these tests runs one transaction at a time, so the order is checked here.
  const { db, plan } = await versioned();
  const said: string[] = [];
  const watched: typeof db = {
    query: db.query,
    transaction: (work) =>
      db.transaction((query) =>
        work((sql, params) => {
          said.push(sql);
          return query(sql, params);
        }),
      ),
  };
  const model: Model = {
    version: plan.version,
    listItems: async () => [{ text: "Add form", howToCheck: "Look." }],
    matchReply: async () => [{ id: 1, saysDone: true, claimQuote: "The form is ready" }],
  };
  const service = createService(watched, model, () => ({ pasting: true, checksPerDay: 9, checksPerVisitor: 9 }));
  const order = (...parts: string[]) => {
    const at = parts.map((part) => said.findIndex((sql) => sql.includes(part)));
    assert.ok(at.every((n, i) => n >= 0 && (i === 0 || n > at[i - 1])), `${parts}: ${at}`);
    said.length = 0;
  };
  const { key } = await service.startForPerson("Add form", "v");
  order("pg_advisory_xact_lock", "where list_code = $1", "insert into public.checks");
  await service.pasteReply(key, "The form is ready", "v");
  order("pg_advisory_xact_lock", "where r.code = $1", "insert into public.readings");
});

test("a reused answer still counts for the visitor, for everyone and for the check", async () => {
  const { begin, service, settings, calls, db } = await versioned();
  settings.checksPerVisitor = 2;
  await service.pasteReply(await begin(), REPLY, "a");
  const second = await begin();
  await service.pasteReply(second, REPLY, "a");
  assert.deepEqual(calls, { list: 1, match: 1 });
  assert.deepEqual((await db.query("select used from public.usage")).map((r) => r.used), [4, 4]);
  await assert.rejects(begin(), status(429));
  settings.checksPerVisitor = 100;
  for (let i = 0; i < 4; i++) await service.pasteReply(second, REPLY, "a");
  await assert.rejects(service.pasteReply(second, REPLY, "a"), /5 replies/);
});

test("a reused answer takes about as long as the first one did, so speed gives nothing away", async () => {
  const { begin, service, db } = await versioned();
  await service.pasteReply(await begin(), REPLY, "a");
  await db.query("update public.checks set list_ms = 400");
  await db.query("update public.readings set took_ms = 400");
  const from = performance.now();
  const key = await begin();
  const between = performance.now();
  await service.pasteReply(key, REPLY, "a");
  assert.ok(between - from >= 300, `list: ${between - from}`);
  assert.ok(performance.now() - between >= 300, `reading: ${performance.now() - between}`);
  // The next one copies the time of the first answer, not of this wait, so it never drifts.
  assert.deepEqual(await db.query("select distinct list_ms from public.checks"), [{ list_ms: 400 }]);
  assert.deepEqual(await db.query("select distinct took_ms from public.readings"), [{ took_ms: 400 }]);
});

test("later replies work on a check with a reused answer", async () => {
  const { begin, service, plan, calls } = await versioned();
  const later = "The phone number is changed.";
  const go = async () => {
    const key = await begin();
    plan.findings = FULL;
    await service.pasteReply(key, REPLY, "a");
    plan.findings = [{ id: 1 }, { id: 2 }, { id: 3, saysDone: true, claimQuote: later }];
    return service.pasteReply(key, later, "a");
  };
  const one = await go();
  const two = await go();
  assert.deepEqual(one.items.map((i) => i.label), ["Shown", "Only claimed", "Only claimed"]);
  assert.deepEqual(two.items, one.items);
  assert.match(two.reply ?? "", /The logo links[\s\S]*\[Later reply\][\s\S]*phone number/);
  assert.deepEqual(calls, { list: 1, match: 2 });
});

test("a check deleted while its reply is being read leaves nothing behind", async () => {
  const { db, count, begin, service } = await versioned();
  const key = await begin();
  const model: Model = {
    version: "v",
    listItems: async () => [],
    matchReply: async () => {
      await service.remove(key);
      return FULL;
    },
  };
  const slow = createService(db, model, () => ({ pasting: true, checksPerDay: 9, checksPerVisitor: 9 }));
  await assert.rejects(slow.pasteReply(key, REPLY, "a"), status(404));
  assert.equal(await count("readings"), 0);
});
