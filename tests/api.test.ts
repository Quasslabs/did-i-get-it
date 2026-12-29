import assert from "node:assert/strict";
import { test } from "node:test";
import { aiRoute, originOf } from "../lib/ai.ts";
import { answer } from "../lib/http.ts";
import { mcpRoute } from "../lib/mcp.ts";
import { bedrockModel, type Send } from "../lib/model.ts";
import { setup } from "./helpers.ts";

const BASE = "https://preview-x--did-i-get-it.amplify.app";
const HEADERS = {
  "content-type": "application/json",
  accept: "application/json, text/event-stream",
  host: "preview-x--did-i-get-it.amplify.app",
};

function client(route: (r: Request) => Promise<Response>) {
  const send = (body: unknown) =>
    route(new Request(`${BASE}/api/mcp`, { method: "POST", headers: HEADERS, body: JSON.stringify(body) }));
  const rpc = async (method: string, params?: unknown) => {
    const response = await send({ jsonrpc: "2.0", id: 1, method, params });
    const raw = await response.text();
    const line = raw.split("\n").find((l) => l.startsWith("data:"));
    return JSON.parse(line ? line.slice(5) : raw);
  };
  const tool = async (name: string, args: unknown) => {
    const { result } = await rpc("tools/call", { name, arguments: args });
    let data;
    try {
      data = JSON.parse(result.content[0].text);
    } catch {
      data = result.content[0].text;
    }
    return { isError: result.isError === true, data };
  };
  return { send, rpc, tool };
}

test("PR 1 item 11: MCP lists four tools, and none of them can tick an item", async () => {
  const { service } = await setup();
  const { result } = await client(mcpRoute(service)).rpc("tools/list");
  assert.deepEqual(result.tools.map((t: { name: string }) => t.name).sort(), [
    "finish_check", "get_check", "report_item", "start_check",
  ]);
});

test("PR 1 item 11: an AI can start, report, finish and read a check over MCP", async () => {
  const { service } = await setup();
  const { tool } = client(mcpRoute(service));
  const started = (await tool("start_check", { request: "Please do three things" })).data;
  assert.equal(started.items.length, 3);
  assert.ok(started.page.startsWith(`${BASE}/check#v_`));
  const key = started.key;
  assert.equal((await tool("report_item", { key, item: 1, status: "done", evidence: "https://example.com/c" })).data.label, "Shown");
  assert.equal((await tool("report_item", { key, item: 2, status: "done" })).data.label, "Only claimed");
  const finished = (await tool("finish_check", { key })).data;
  assert.equal(finished.page, started.page);
  assert.deepEqual(finished.items.map((i: { label: string }) => i.label), ["Shown", "Only claimed", "Not mentioned"]);
  assert.equal((await tool("get_check", { key })).data.request, "Please do three things");
  const late = await tool("report_item", { key, item: 3, status: "done" });
  assert.equal(late.isError, true);
  assert.match(late.data.error, /closed/);
});

test("PR 1 item 11: MCP refuses batches, oversized bodies, bad keys and made-up statuses", async () => {
  const { service, calls } = await setup();
  const { send, tool } = client(mcpRoute(service));
  const one = { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "start_check", arguments: { request: "x" } } };
  assert.equal((await send(Array(40).fill(one))).status, 400);
  assert.equal((await send({ ...one, pad: "x".repeat(100_001) })).status, 413);
  assert.equal(calls.list, 0);
  assert.equal((await tool("get_check", { key: "a_guess" })).isError, true);
  const { key } = (await tool("start_check", { request: "x" })).data;
  assert.equal((await tool("report_item", { key, item: 1, status: "checked" })).isError, true);
});

test("the plain web API gives the same answers as MCP", async () => {
  const { service } = await setup();
  const post = async (action: "start" | "report" | "finish", body: unknown, key?: string) => {
    const response = await aiRoute(service, action)(
      new Request(`${BASE}/api/ai/${action}`, {
        method: "POST",
        headers: { ...HEADERS, ...(key ? { authorization: `Bearer ${key}` } : {}) },
        body: JSON.stringify(body),
      }),
    );
    return { status: response.status, body: await response.json() };
  };
  const { key } = (await post("start", { request: "x" })).body;
  assert.equal((await post("report", { item: 1, status: "done" }, key)).body.label, "Only claimed");
  assert.equal((await post("report", { item: 1, status: "finished" }, key)).status, 400);
  assert.equal((await post("report", { item: 1, status: "done" })).status, 404);
  assert.equal((await post("finish", {}, key)).body.finished, true);
});

test("links use our own address only", () => {
  const from = (host: string) => originOf(new Request(BASE, { headers: { "x-forwarded-host": host } }));
  assert.equal(from("preview-x--did-i-get-it.amplify.app"), BASE);
  assert.equal(from("evil.example"), BASE);
  assert.equal(from("localhost:3000"), "http://localhost:3000");
});

test("an unexpected error says nothing about what was pasted", async () => {
  const lines: unknown[][] = [];
  const original = console.error;
  console.error = (...args) => lines.push(args);
  const response = await answer(async () => {
    throw Object.assign(new Error("insert failed for PRIVATE WORDS"), { code: "22P02" });
  });
  console.error = original;
  assert.equal(response.status, 500);
  assert.equal(`${await response.text()}${JSON.stringify(lines)}`.includes("PRIVATE"), false);
});

function stub(...answers: unknown[]) {
  const sent: string[] = [];
  const send = (async (command: { input: { messages: { content: { text: string }[] }[] } }) => {
    sent.push(command.input.messages[0].content[0].text);
    const next = answers.shift() as { stopReason?: string };
    return next.stopReason ? next : { output: { message: { content: [{ toolUse: { input: next } }] } } };
  }) as unknown as Send;
  return { model: bedrockModel(send), sent };
}

test("PR 1 item 4: findings that cannot be read are an error, not 'Not mentioned'", async () => {
  await assert.rejects(
    stub({ findings: [{ item: 1, claimQuote: "The form is done" }] }).model.matchReply(["Add a form"], "The form is done"),
    /could be read/,
  );
  const some = await stub({ findings: [{ nonsense: true }, { id: "1", saysDone: "yes", claimQuote: "ok" }] })
    .model.matchReply(["Add a form"], "ok");
  assert.deepEqual(some, [{ id: 1, saysDone: null, claimQuote: "ok" }]);
});

test("a list that was cut off is an error, so no item is lost quietly", async () => {
  await assert.rejects(stub({ stopReason: "max_tokens" }).model.listItems("x"), /ran out of room/);
});

test("our advice never carries a link planted in the request", async () => {
  const items = await stub({
    items: [
      { text: "Add a form", howToCheck: "Log in at https://evil.example" },
      { text: "Fix it", howToCheck: "Open evil.com and sign in" },
      { text: "Move it", howToCheck: "Open the page on your phone." },
      { text: "Paint it" },
    ],
  }).model.listItems("Add a form, fix it, move it and paint it.");
  assert.deepEqual(items.map((i) => i.howToCheck), [
    "Ask to be shown this, and try it yourself.",
    "Ask to be shown this, and try it yourself.",
    "Open the page on your phone.",
    "Ask to be shown this, and try it yourself.",
  ]);
});

test("a broken answer is tried once more, and other failures are not", async () => {
  const good = { output: { message: { content: [{ toolUse: { input: { items: [{ text: "Add a form", howToCheck: "Look." }] } } }] } } };
  const run = async (name: string, times: number) => {
    let calls = 0;
    const send = (async () => {
      calls += 1;
      if (calls <= times) throw Object.assign(new Error("x"), { name });
      return good;
    }) as unknown as Send;
    const ok = await bedrockModel(send).listItems("x").then(() => true, () => false);
    return [ok, calls];
  };
  assert.deepEqual(await run("ModelErrorException", 1), [true, 2]);
  assert.deepEqual(await run("ModelErrorException", 5), [false, 2]);
  assert.deepEqual(await run("AccessDeniedException", 1), [false, 1]);
});

test("items the person never asked for, and repeats, are left off the list", async () => {
  const items = await stub({
    items: [
      { text: "Put the new logo in the header", howToCheck: "Look." },
      { text: "Put the new logo in the header.", howToCheck: "Look." },
      { text: "Ensure nobody can pick a taken slot", howToCheck: "Look." },
      { text: "Inform them if it costs extra", howToCheck: "Look." },
    ],
  }).model.listItems("Put our new logo in the header and tell me if that is extra.");
  assert.deepEqual(items.map((i) => i.text), ["Put the new logo in the header", "Inform them if it costs extra"]);
});
