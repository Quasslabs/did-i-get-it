import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { inspect } from "node:util";
import { sameVisit } from "../app/call.ts";
import { aiRoute } from "../lib/ai.ts";
import { answer, personalKey } from "../lib/http.ts";
import { mcpRoute } from "../lib/mcp.ts";
import { createService } from "../lib/service.ts";
import { aiSetup } from "../lib/words.ts";
import { setup } from "./helpers.ts";

const BASE = "https://preview-x--did-i-get-it.amplify.app";
process.env.SITE_ORIGIN = BASE;
const status = (code: number) => (error: unknown) => (error as { status?: number }).status === code;
const refused = (error: unknown) => status(403)(error) || status(404)(error);
const SEEN = { label: "Not mentioned", quote: null, note: null };
const messageOf = (work: Promise<unknown>) => work.then(() => "no error", (e: Error) => e.message);

type Made = Awaited<ReturnType<typeof setup>>;

// Calls one MCP tool, with the personal key in the header as an AI app sends it.
async function tool({ service }: Made, name: string, args: unknown, key?: string) {
  const response = await mcpRoute(service)(
    new Request(`${BASE}/api/mcp`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        ...(key ? { authorization: `Bearer ${key}` } : {}),
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
    }),
  );
  const raw = await response.text();
  const line = raw.split("\n").find((l) => l.startsWith("data:"));
  const message = JSON.parse(line ? line.slice(5) : raw);
  const text = message.result?.content[0].text;
  return { status: response.status, error: message.error?.message, data: text ? JSON.parse(text) : null };
}

const web = ({ service }: Made, action: "start" | "report" | "finish" | "get" | "delete", key?: string, body?: unknown) =>
  aiRoute(service, action)(
    new Request(`${BASE}/api/ai/x`, {
      method: body ? "POST" : "GET",
      headers: { "content-type": "application/json", ...(key ? { authorization: `Bearer ${key}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    }),
  );

test("the whole path: make a key, the AI reports over MCP, the person ticks a box", async () => {
  const made = await setup();
  const { service } = made;
  const mine = await service.createPage("v");
  assert.match(mine.page, /^o_/);
  assert.match(mine.aiKey, /^k_/);

  const first = (await tool(made, "start_check", { request: "First   job\nplease" }, mine.aiKey)).data;
  await tool(made, "report_item", { key: first.key, item: 1, status: "done", evidence: "https://example.com/c" }, mine.aiKey);
  await tool(made, "report_item", { key: first.key, item: 2, status: "done" }, mine.aiKey);
  await tool(made, "finish_check", { key: first.key }, mine.aiKey);
  assert.equal((await web(made, "start", mine.aiKey, { request: "Second job" })).status, 200);

  const page = await service.readPage(mine.page);
  assert.deepEqual(page.checks.map((c) => c.title), ["Second job", "First job please"]);
  assert.deepEqual(page.checks[1].counts, {
    Shown: 1, "Only claimed": 1, "Not finished": 0, "Not mentioned": 1, "You checked it": 0,
  });
  assert.deepEqual(page.checks.map((c) => c.finished), [false, true]);

  const key = `${mine.page}.${page.checks[1].id}`;
  const check = await service.read(key);
  assert.deepEqual(
    [check.role, check.startedBy, check.onPage, check.canCheck, check.canDelete, check.keys!.agent],
    ["person", "ai", true, true, true, undefined],
  );
  const { label, quote, note } = check.items[0];
  assert.equal((await service.setChecked(key, 1, true, { label, quote, note })).items[0].checked, true);
  const { counts } = (await service.readPage(mine.page)).checks[1];
  assert.deepEqual([counts["You checked it"], counts.Shown], [1, 0]);
});

test("the AI key cannot tick, read the private page, see its link, or delete", async () => {
  const made = await setup();
  const { service } = made;
  const mine = await service.createPage("v");
  const started = (await tool(made, "start_check", { request: "x" }, mine.aiKey)).data;
  const view = started.page.split("#")[1];
  const { id } = (await service.readPage(mine.page)).checks[0];

  // Everything the AI holds, and everything it could build from it.
  for (const held of [mine.aiKey, started.key, view, mine.aiKey.replace("k_", "o_"), started.key.replace("a_", "o_")]) {
    await assert.rejects(service.readPage(held), status(404));
    await assert.rejects(service.replaceAiKey(held), status(404));
    await assert.rejects(service.deletePage(held), status(404));
    for (const k of [held, `${held}.${id}`]) {
      await assert.rejects(service.setChecked(k, 1, true, SEEN), refused);
      await assert.rejects(service.remove(k), refused);
      await assert.rejects(service.pasteReply(k, "All done", "v"), refused);
    }
  }
  assert.match((await tool(made, "delete_check", { key: started.key }, mine.aiKey)).data.error, /from their private page/);
  assert.equal((await web(made, "delete", started.key)).status, 403);
  assert.equal((await web(made, "delete", mine.aiKey)).status, 403);

  const seen = [
    started,
    (await tool(made, "get_check", { key: started.key }, mine.aiKey)).data,
    (await tool(made, "report_item", { key: started.key, item: 1, status: "done" }, mine.aiKey)).data,
    (await tool(made, "finish_check", { key: started.key }, mine.aiKey)).data,
    await service.read(started.key),
    await service.read(view),
  ];
  assert.doesNotMatch(JSON.stringify(seen), /o_[A-Za-z0-9_-]{43}|"p_/);
  assert.equal((await service.readPage(mine.page)).checks.length, 1);
});

test("one person can never reach another person's checks", async () => {
  const made = await setup();
  const { service } = made;
  const ana = await service.createPage("a");
  const ben = await service.createPage("b");
  await tool(made, "start_check", { request: "Ana's job" }, ana.aiKey);
  const alone = await service.startForPerson("Nobody's page", "c");
  const [{ id }] = (await service.readPage(ana.page)).checks;

  assert.deepEqual((await service.readPage(ben.page)).checks, []);
  for (const other of [id, "1", "2", "3"]) {
    const key = `${ben.page}.${other}`;
    await assert.rejects(service.read(key), status(404));
    await assert.rejects(service.setChecked(key, 1, true, SEEN), status(404));
    await assert.rejects(service.remove(key), status(404));
  }
  // A check that belongs to no page is out of reach too.
  await assert.rejects(service.read(`${ana.page}.2`), status(404));
  await service.deletePage(ben.page);
  assert.equal((await service.readPage(ana.page)).checks.length, 1);
  assert.equal((await service.read(alone.key)).request, "Nobody's page");
});

test("made-up page links and check numbers are refused, never an error", async () => {
  const { service } = await setup();
  const { page } = await service.createPage("v");
  for (const bad of [page, `${page}.`, `${page}.0`, `${page}.-1`, `${page}.1 or 1=1`, `${page}.${"9".repeat(40)}`, `${page}.1.1`, `${page}x.1`]) {
    await assert.rejects(service.read(bad), status(404));
  }
  for (const bad of [undefined, "", "o_", `${page}x`, `o_${"A".repeat(43)}`]) await assert.rejects(service.readPage(bad), status(404));
});

test("replacing the AI key stops the old one at once, for new checks and for open ones", async () => {
  const made = await setup();
  const { service, calls } = made;
  const mine = await service.createPage("v");
  const open = (await tool(made, "start_check", { request: "x" }, mine.aiKey)).data;
  const { aiKey } = await service.replaceAiKey(mine.page);
  assert.notEqual(aiKey, mine.aiKey);

  assert.equal((await tool(made, "start_check", { request: "x" }, mine.aiKey)).status, 401);
  assert.equal((await web(made, "start", mine.aiKey, { request: "x" })).status, 401);
  assert.equal(calls.list, 1);
  // The old key also gave out a key for each check. Those stop as well.
  for (const key of [undefined, aiKey]) {
    assert.match((await tool(made, "report_item", { key: open.key, item: 1, status: "done" }, key)).data.error, /not found/);
  }
  await assert.rejects(service.read(open.key), status(404));
  // The read-only link and the person's own page go on working.
  assert.equal((await service.read(open.page.split("#")[1])).role, "viewer");
  assert.equal((await tool(made, "start_check", { request: "y" }, aiKey)).status, 200);
  assert.equal((await service.readPage(mine.page)).checks.length, 2);
});

test("a key replaced or deleted while a list is being made puts nothing on the page", async () => {
  for (const change of ["replaceAiKey", "deletePage"] as const) {
    const { service, plan, db } = await setup();
    const mine = await service.createPage("v");
    plan.during = () => service[change](mine.page);
    await assert.rejects(service.startForAgent("x", "v", mine.aiKey), status(401));
    assert.equal((await db.query("select id from public.checks")).length, 0);
  }
});

test("review D1: a finish that was under way when the key was replaced changes nothing", async () => {
  const made = await setup();
  const mine = await made.service.createPage("v");
  const { key } = await made.service.startForAgent("x", "v", mine.aiKey);
  const finishedAt = async () => (await made.db.query("select finished_at from public.checks"))[0].finished_at;
  // The key is replaced right after the first lookup that does not hold the check.
  let atReplacement: unknown;
  const query = async (sql: string, params?: unknown[]) => {
    const rows = await made.db.query(sql, params);
    if (atReplacement === undefined && sql.startsWith("select * from public.checks")) {
      atReplacement = await finishedAt();
      await made.service.replaceAiKey(mine.page);
    }
    return rows;
  };
  const service = createService({ ...made.db, query: query as typeof made.db.query }, {} as never, () => made.settings);
  await service.finish(key).catch(() => {});
  assert.notEqual(atReplacement, undefined);
  assert.deepEqual(await finishedAt(), atReplacement);
});

test("a wrong, replaced, out of date and deleted AI key all get the same answer, and spend nothing", async () => {
  const made = await setup();
  const { service, db, calls } = made;
  const replaced = await service.createPage("a");
  await service.replaceAiKey(replaced.page);
  const deleted = await service.createPage("b");
  await service.deletePage(deleted.page);
  const old = await service.createPage("c");
  // A page with a check stays open after its key stops, so this key is refused by its date alone.
  await service.startForAgent("x", "v", old.aiKey);
  await db.query("update public.pages set key_expires_at = now() - interval '1 second' where id = (select max(id) from public.pages)");

  const answers = new Set<string>();
  for (const key of ["k_short", "nonsense", `k_${"A".repeat(43)}`, replaced.aiKey, deleted.aiKey, old.aiKey]) {
    const mcp = await tool(made, "start_check", { request: "x" }, key);
    const api = await web(made, "start", key, { request: "x" });
    answers.add(`${mcp.status} ${mcp.error}`).add(`${api.status} ${(await api.json()).error}`);
  }
  assert.equal(answers.size, 1, [...answers].join("\n"));
  assert.match([...answers][0], /^401 /);
  assert.equal(calls.list, 1);
  assert.equal((await db.query("select used from public.usage where who = 'total'"))[0].used, 1);

  const gone = `o_${"A".repeat(43)}`;
  assert.equal(await messageOf(service.readPage(gone)), await messageOf(service.readPage(deleted.page)));
  assert.equal(await messageOf(service.read(`${gone}.1`)), await messageOf(service.read(`${deleted.page}.1`)));
});

test("a wrong key never becomes a check with no owner, and a check's own key in the header changes nothing", async () => {
  const header = (value?: string) => personalKey(new Request(BASE, { headers: value ? { authorization: value } : {} }));
  assert.equal(header(), undefined);
  for (const own of ["p", "v", "a"]) assert.equal(header(`Bearer ${own}_abc`), undefined);
  assert.equal(header("Bearer k_abc"), "k_abc");
  assert.equal(header("k_abc"), "k_abc");
  assert.equal(header("Bearer k_abc extra"), "Bearer k_abc extra");

  const made = await setup();
  const own = (await tool(made, "start_check", { request: "x" })).data;
  assert.equal((await tool(made, "get_check", { key: own.key }, own.key)).data.request, "x");
  assert.equal((await tool(made, "start_check", { request: "y" }, own.key)).status, 200);
  assert.deepEqual((await tool(made, "delete_check", { key: own.key })).data, { deleted: true });
});

test("only one-way codes are stored, for the page link and the key", async () => {
  const { service, db } = await setup();
  const mine = await service.createPage("9.9.9.9");
  const { aiKey } = await service.replaceAiKey(mine.page);
  await service.startForAgent("x", "9.9.9.9", aiKey);
  const stored = JSON.stringify([
    await db.query("select * from public.pages"),
    await db.query("select * from public.checks"),
    await db.query("select * from public.usage"),
  ]);
  for (const secret of [mine.page, mine.aiKey, aiKey, "9.9.9.9"]) assert.equal(stored.includes(secret), false);
});

test("keys are never logged, not even when the database fails", async (t) => {
  const made = await setup();
  const mine = await made.service.createPage("v");
  const logged: unknown[] = [];
  t.mock.method(console, "error", (...args: unknown[]) => logged.push(...args));
  // An error that quotes everything, as a database error can.
  made.db.query = async () => {
    throw new Error(`failed for ${mine.aiKey} and ${mine.page}`);
  };
  const answers = [
    await tool(made, "start_check", { request: "x" }, mine.aiKey),
    await web(made, "start", mine.aiKey, { request: "x" }).then(async (r) => ({ status: r.status, body: await r.text() })),
    await answer(() => made.service.readPage(mine.page)).then(async (r) => ({ status: r.status, body: await r.text() })),
  ];
  assert.deepEqual(answers.map((a) => a.status), [500, 500, 500]);
  assert.equal(logged.length, 9);
  assert.doesNotMatch(inspect([logged, answers], { depth: 9 }), /[ko]_[A-Za-z0-9_-]{43}/);
});

test("a key is no way round the visitor's limit, whoever's key it is and however many there are", async () => {
  const { service, calls, db } = await setup({ checksPerVisitor: 1 });
  const one = await service.createPage("a");
  const two = await service.createPage("a");
  // One check a day is two readings. Each start is one.
  await service.startForAgent("x", "9.9.9.9", one.aiKey);
  await service.startForAgent("x", "9.9.9.9", two.aiKey);
  for (const key of [one.aiKey, two.aiKey, undefined]) {
    await assert.rejects(service.startForAgent("x", "9.9.9.9", key), status(429));
  }
  assert.equal(calls.list, 2);
  assert.equal((await db.query("select used from public.usage where who = 'total'"))[0].used, 2);
});

test("a key has the same daily limit itself, so many connections cannot add up, and a refusal costs nobody", async () => {
  const { service, calls, db } = await setup({ checksPerVisitor: 1 });
  const mine = await service.createPage("v");
  await service.startForAgent("x", "1.1.1.1", mine.aiKey);
  await service.startForAgent("x", "2.2.2.2", mine.aiKey);
  const used = () => db.query("select who, used from public.usage order by who");
  const before = await used();
  await assert.rejects(service.startForAgent("x", "3.3.3.3", mine.aiKey), /This AI key has used its 1 free check for today/);
  // A new key for the same page does not start again at zero.
  const { aiKey } = await service.replaceAiKey(mine.page);
  await assert.rejects(service.startForAgent("x", "3.3.3.3", aiKey), status(429));
  assert.deepEqual(await used(), before);
  assert.equal(calls.list, 2);
});

test("the whole-site limit and the off switch hold for keys too", async () => {
  const { service, settings, calls } = await setup({ checksPerDay: 1 });
  const mine = await service.createPage("v");
  await service.startForAgent("x", "a", mine.aiKey);
  await service.startForAgent("x", "b", mine.aiKey);
  await assert.rejects(service.startForAgent("x", "c", mine.aiKey), /for everyone are used up/);
  assert.equal(calls.list, 2);
  settings.pasting = false;
  await assert.rejects(service.startForAgent("x", "d", mine.aiKey), status(503));
  await assert.rejects(service.createPage("d"), status(503));
  // What is already there can still be read and erased.
  assert.equal((await service.readPage(mine.page)).checks.length, 2);
  await service.deletePage(mine.page);
});

test("one visitor can make three keys a day, even all at once", async () => {
  const { service, db } = await setup();
  const all = await Promise.allSettled(Array.from({ length: 6 }, () => service.createPage("9.9.9.9")));
  assert.equal(all.filter((r) => r.status === "fulfilled").length, 3);
  assert.equal((await db.query("select id from public.pages")).length, 3);
  assert.match(await messageOf(service.createPage("9.9.9.9")), /has made its 3 AI keys for today/);
  await service.createPage("8.8.8.8");
});

test("30 days: the key stops, its checks keep their own 30 days, then everything is erased", async () => {
  const { service, db } = await setup();
  const mine = await service.createPage("v");
  await service.startForAgent("x", "v", mine.aiKey);
  const [{ days }] = await db.query("select extract(day from key_expires_at - created_at)::int as days from public.pages");
  assert.equal(days, 30);

  await db.query("update public.pages set key_expires_at = now() - interval '1 second'");
  await assert.rejects(service.startForAgent("x", "v", mine.aiKey), status(401));
  const late = await service.readPage(mine.page);
  assert.deepEqual([late.keyWorks, late.checks.length], [false, 1]);

  await db.query("update public.checks set expires_at = now() - interval '1 second'");
  await assert.rejects(service.readPage(mine.page), status(404));
  await assert.rejects(service.replaceAiKey(mine.page), status(404));
  // The page itself is erased an hour late, in case a check was being saved at that very moment.
  await service.createPage("v");
  assert.equal((await db.query("select id from public.pages")).length, 2);
  await db.query("update public.pages set key_expires_at = now() - interval '2 hours' where key_expires_at < now()");
  await service.createPage("v");
  assert.equal((await db.query("select id from public.pages")).length, 2);
  assert.equal((await db.query("select id from public.checks")).length, 0);
});

test("a new key gets its own 30 days, and no check is kept longer for it", async () => {
  const { service, db } = await setup();
  const mine = await service.createPage("v");
  await service.startForAgent("x", "v", mine.aiKey);
  const ends = async () => (await db.query("select expires_at from public.checks"))[0].expires_at;
  const before = await ends();
  await db.query("update public.pages set key_expires_at = now() + interval '1 day'");
  await service.replaceAiKey(mine.page);
  const [{ days }] = await db.query(
    "select round(extract(epoch from key_expires_at - now()) / 86400)::int as days from public.pages",
  );
  assert.equal(days, 30);
  assert.deepEqual(await ends(), before);
});

test("deleting everything erases the page, its checks and every link to them, and only those", async () => {
  const { service, db } = await setup();
  const mine = await service.createPage("v");
  const a = await service.startForAgent("x", "v", mine.aiKey);
  const other = await service.startForAgent("other", "v");
  await service.deletePage(mine.page);
  for (const key of [a.key, a.view, `${mine.page}.1`]) await assert.rejects(service.read(key), status(404));
  await assert.rejects(service.readPage(mine.page), status(404));
  assert.equal((await db.query("select * from public.pages")).length, 0);
  assert.equal((await db.query("select distinct check_id from public.items")).length, 1);
  assert.equal((await service.read(other.key)).request, "other");
});

test("the person can delete one check from their page", async () => {
  const { service } = await setup();
  const mine = await service.createPage("v");
  await service.startForAgent("one", "v", mine.aiKey);
  await service.startForAgent("two", "v", mine.aiKey);
  const { checks } = await service.readPage(mine.page);
  await service.remove(`${mine.page}.${checks[0].id}`);
  assert.deepEqual((await service.readPage(mine.page)).checks.map((c) => c.title), ["one"]);
});

test("labels are no looser with a personal key", async () => {
  const { service } = await setup();
  const mine = await service.createPage("v");
  const { key } = await service.startForAgent("x", "v", mine.aiKey);
  assert.equal((await service.report(key, { item: 1, status: "done", evidence: "trust me, it works" })).label, "Only claimed");
  assert.equal((await service.report(key, { item: 2, status: "not_done", evidence: "https://example.com" })).label, "Not finished");
});

test("the setup text holds the AI key in every form", () => {
  const key = `k_${"B".repeat(43)}`;
  const made = aiSetup(BASE, key);
  assert.equal(
    made.claudeCode,
    `claude mcp add --transport http did-i-get-it ${BASE}/api/mcp --scope user --header "Authorization: Bearer ${key}"`,
  );
  assert.deepEqual(JSON.parse(made.json).mcpServers["did-i-get-it"], {
    type: "http",
    url: `${BASE}/api/mcp`,
    headers: { Authorization: `Bearer ${key}` },
  });
  assert.ok(made.curl.includes(`${BASE}/api/ai/start`) && made.curl.includes(`Bearer ${key}`));
});

// The personal key together with answers that are used again.
const REQUEST = "Please add a contact form, link the logo and change the phone number.";

async function versioned(options: Parameters<typeof setup>[0] = {}) {
  const made = await setup(options);
  made.plan.version = "model-1|rules-1";
  const count = async (table: string) => (await made.db.query(`select count(*)::int as n from public.${table}`))[0].n;
  return { ...made, count };
}

test("a check started with a personal key uses a saved answer, and gives one, across people", async () => {
  const { service, calls, plan } = await versioned();
  const ana = await service.createPage("a");
  const ben = await service.createPage("b");
  const one = await service.startForAgent(REQUEST, "a", ana.aiKey);
  plan.items = ["Something else"];
  const two = await service.startForAgent(REQUEST, "b", ben.aiKey);
  const { key } = await service.startForPerson(REQUEST, "c");
  assert.deepEqual(two.items, one.items);
  assert.deepEqual((await service.read(key)).items.map((i) => i.text), one.items.map((i) => i.text));
  assert.equal(calls.list, 1);
  // Only the model's list is shared. Each page holds its own check and nothing else.
  await service.report(one.key, { item: 1, status: "done", evidence: "https://example.com/private" });
  const [mine] = (await service.readPage(ana.page)).checks;
  const other = await service.readPage(ben.page);
  assert.equal(other.checks.length, 1);
  assert.notEqual(other.checks[0].id, mine.id);
  assert.equal(other.checks[0].counts["Not mentioned"], 3);
  await assert.rejects(service.read(`${ben.page}.${mine.id}`), status(404));
});

test("a saved answer still counts for the visitor, for the key and for everyone", async () => {
  const { service, calls, db, settings } = await versioned({ checksPerVisitor: 1 });
  const mine = await service.createPage("v");
  await service.startForAgent(REQUEST, "1.1.1.1", mine.aiKey);
  await service.startForAgent(REQUEST, "2.2.2.2", mine.aiKey);
  assert.equal(calls.list, 1);
  assert.equal((await db.query("select used from public.usage where who = 'total'"))[0].used, 2);
  await assert.rejects(service.startForAgent(REQUEST, "3.3.3.3", mine.aiKey), /This AI key has used/);
  const two = await service.createPage("v");
  await service.startForAgent(REQUEST, "1.1.1.1", two.aiKey);
  await assert.rejects(service.startForAgent(REQUEST, "1.1.1.1", two.aiKey), /This internet connection has used/);
  settings.checksPerDay = 1;
  await assert.rejects(service.startForAgent(REQUEST, "4.4.4.4", two.aiKey), /for everyone are used up/);
  assert.equal(calls.list, 1);
});

test("a wrong key learns nothing from a saved answer", async () => {
  const { service, db } = await versioned();
  await service.startForPerson(REQUEST, "a");
  await db.query("update public.checks set list_ms = 3000");
  const from = performance.now();
  await assert.rejects(service.startForAgent(REQUEST, "b", `k_${"A".repeat(43)}`), status(401));
  assert.ok(performance.now() - from < 2000, "refused before the saved answer was looked for");
});

test("a key replaced or deleted while a saved answer waits its turn puts nothing on the page", async () => {
  for (const change of ["replaceAiKey", "deletePage"] as const) {
    const { service, db, count, calls } = await versioned();
    await service.startForPerson(REQUEST, "a");
    await db.query("update public.checks set list_ms = 600");
    const mine = await service.createPage("v");
    const work = assert.rejects(service.startForAgent(REQUEST, "v", mine.aiKey), status(401));
    await sleep(100);
    await service[change](mine.page);
    await work;
    assert.equal(await count("checks"), 1);
    assert.equal(calls.list, 1);
  }
});

test("deleting a page, or its 30 days ending, erases its saved answers and nobody else's", async () => {
  for (const end of ["delete", "sweep"]) {
    const { service, db, count, calls, plan } = await versioned();
    const mine = await service.createPage("v");
    await service.startForAgent(REQUEST, "v", mine.aiKey);
    // Nobody can paste a reply on such a check today. If one ever holds a reading, it goes too.
    await db.query("insert into public.readings select id, 'code', '[]', 1 from public.checks");
    const other = await service.startForPerson("Another request", "a");
    await db.query("insert into public.readings select id, 'other', '[]', 1 from public.checks where page_id is null");
    if (end === "delete") await service.deletePage(mine.page);
    else {
      await db.query("update public.checks set expires_at = now() - interval '1 second' where page_id is not null");
      await db.query("update public.pages set key_expires_at = now() - interval '2 hours'");
      await service.createPage("z");
      await assert.rejects(service.readPage(mine.page), status(404));
    }
    assert.deepEqual([await count("checks"), await count("items"), await count("readings")], [1, 3, 1], end);
    assert.equal((await service.read(other.key)).request, "Another request");
    // The saved list went with the page, so the same request is read by the model again.
    plan.items = ["Something else"];
    const { items } = await service.startForAgent(REQUEST, "v");
    assert.deepEqual(items.map((i) => i.text), ["Something else"]);
    assert.equal(calls.list, 3);
  }
});

test("locks are taken in one order: the page, then the answer, then the check", async () => {
  // The database in these tests runs one transaction at a time, so the order is checked here.
  const { db, plan, settings } = await versioned();
  const said: string[] = [];
  const watched: typeof db = {
    query: db.query,
    transaction: (work) =>
      db.transaction((query) => work((sql, params) => (said.push(sql), query(sql, params)))),
  };
  const model = { version: plan.version, listItems: async () => [{ text: "Add form", howToCheck: "Look." }], matchReply: async () => [] };
  const service = createService(watched, model, () => settings);
  const order = (...parts: string[]) => {
    const at = parts.map((part) => said.findIndex((sql) => sql.includes(part)));
    assert.ok(at.every((n, i) => n >= 0 && (i === 0 || n > at[i - 1])), `${parts}: ${at}`);
    said.length = 0;
  };
  const mine = await service.createPage("v");
  said.length = 0;
  await service.startForAgent("Add form", "v", mine.aiKey);
  order("from public.pages where ai_hash = $1 and key_expires_at > now() for update", "pg_advisory_xact_lock", "where list_code = $1", "insert into public.checks");
  await service.replaceAiKey(mine.page);
  assert.equal(said.some((sql) => sql.includes("pg_advisory")), false);
  order("update public.pages", "update public.checks");

  // An AI's report and finish hold the check, so a key replaced at that moment comes first or waits.
  const { key } = await service.startForAgent("Add form", "v");
  said.length = 0;
  await service.report(key, { item: 1, status: "done" });
  order("where agent_hash = $1 and expires_at > now() for update", "update public.items");
  await service.finish(key);
  order("where agent_hash = $1 and expires_at > now() for update", "set finished_at");
});

test("review L2: a check on a private page has a link to share that can only read", async () => {
  const made = await setup();
  const { service, db } = made;
  const mine = await service.createPage("v");
  const started = await service.startForAgent("x", "v", mine.aiKey);
  const other = await service.startForAgent("y", "v", mine.aiKey);
  const checks = (await service.readPage(mine.page)).checks;
  const key = `${mine.page}.${checks[1].id}`;
  const state = await service.read(key);
  const share = state.keys!.view;
  assert.match(share, /^v_[A-Za-z0-9_-]{43}$/);
  assert.equal(state.keys!.agent, undefined);
  // The same link every time, and another one for another check.
  assert.equal((await service.read(key)).keys!.view, share);
  assert.notEqual((await service.read(`${mine.page}.${checks[0].id}`)).keys!.view, share);

  const shared = await service.read(share);
  assert.deepEqual([shared.request, shared.role, shared.canCheck, shared.canDelete, shared.keys], ["x", "viewer", false, false, undefined]);
  await assert.rejects(service.setChecked(share, 1, true, SEEN), status(403));
  await assert.rejects(service.remove(share), status(403));
  await assert.rejects(service.report(share, { item: 1, status: "done" }), status(403));
  await assert.rejects(service.readPage(share), status(404));
  // Nobody else is shown it, it is not stored, and it does not give the page away.
  for (const held of [started.key, started.view, share]) {
    assert.equal(JSON.stringify(await service.read(held)).includes(share), false);
  }
  assert.equal(JSON.stringify(await db.query("select * from public.checks")).includes(share), false);
  assert.equal(JSON.stringify(shared).includes(mine.page), false);

  // It goes on working after the AI key is replaced, and stops with the check.
  await service.replaceAiKey(mine.page);
  assert.equal((await service.read(share)).request, "x");
  await service.remove(key);
  await assert.rejects(service.read(share), status(404));
  assert.equal((await service.read(other.view)).request, "y");
});

test("the 401 says what to do, and is never kept by a cache", async () => {
  const { service } = await setup();
  const response = await mcpRoute(service)(
    new Request(`${BASE}/api/mcp`, { method: "POST", headers: { authorization: "Bearer wrong" }, body: "{}" }),
  );
  assert.equal(response.status, 401);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.match(
    (await response.json()).error.message,
    /Send your key as "Authorization: Bearer k_\.\.\.", or remove that header if you have no personal key\.$/,
  );
});

test("an answer counts only for the visit that asked for it, not for a later visit to the same address", () => {
  const listeners: (() => void)[] = [];
  const location = { hash: "#a" };
  const window = { location, addEventListener: (_: string, heard: () => void) => listeners.push(heard) };
  Object.assign(globalThis, { window });
  const go = (hash: string) => {
    location.hash = hash;
    for (const heard of listeners) heard();
  };
  try {
    const first = sameVisit("a");
    assert.equal(first(), true);
    assert.equal(sameVisit("b")(), false);
    // The address changes a moment before the browser says so.
    location.hash = "#b";
    assert.equal(first(), false);
    go("#b");
    go("#a");
    assert.equal(first(), false);
    assert.equal(sameVisit("a")(), true);
  } finally {
    Reflect.deleteProperty(globalThis, "window");
  }
});
