import assert from "node:assert/strict";
import { test } from "node:test";
import { aiRoute, siteOrigin } from "../lib/ai.ts";
import { answer, bearer, visitorOf } from "../lib/http.ts";
import { mcpRoute } from "../lib/mcp.ts";
import { bedrockModel, hasEverydayEnglish, modelFrom, type Send } from "../lib/model.ts";
import { freeChecks, inLocalTime } from "../lib/words.ts";
import { setup } from "./helpers.ts";

const BASE = "https://preview-x--did-i-get-it.amplify.app";
process.env.SITE_ORIGIN = BASE;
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

test("PR 1 item 11: MCP lists five tools, and none of them can tick an item", async () => {
  const { service } = await setup();
  const { result } = await client(mcpRoute(service)).rpc("tools/list");
  assert.deepEqual(result.tools.map((t: { name: string }) => t.name).sort(), [
    "delete_check", "finish_check", "get_check", "report_item", "start_check",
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

test("delete_check erases an AI's own check, and never one a person started or a shared link", async () => {
  const { service } = await setup();
  const { tool } = client(mcpRoute(service));
  const { key, page } = (await tool("start_check", { request: "x" })).data;
  const view = page.split("#")[1];
  assert.equal((await tool("delete_check", { key: view })).isError, true);
  assert.deepEqual((await tool("delete_check", { key })).data, { deleted: true });
  assert.equal((await tool("get_check", { key })).isError, true);

  const person = (await service.startForPerson("x", "v")).key;
  const agent = (await service.read(person)).keys!.agent!;
  assert.match((await tool("delete_check", { key: agent })).data.error, /Only the person/);
  assert.equal((await service.read(person)).items.length, 3);

  const web = (k: string) =>
    aiRoute(service, "delete")(new Request(`${BASE}/api/ai/check`, { method: "DELETE", headers: { authorization: `Bearer ${k}` } }));
  const again = await service.startForAgent("x", "v");
  assert.equal((await web(again.view)).status, 403);
  assert.equal((await web(agent)).status, 403);
  assert.equal((await web(again.key)).status, 200);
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
  assert.equal((await tool("report_item", { key, item: 99999999999, status: "done" })).isError, true);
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

test("review M4: links use the site's own setting, whatever address the caller claims", async () => {
  const { service } = await setup();
  const response = await aiRoute(service, "start")(
    new Request("https://evil.example/api/ai/start", {
      method: "POST",
      headers: { ...HEADERS, host: "evil.example", "x-forwarded-host": "evil.amplify.app" },
      body: JSON.stringify({ request: "x" }),
    }),
  );
  assert.ok((await response.json()).page.startsWith(`${BASE}/check#v_`));
  assert.equal(siteOrigin({ NODE_ENV: "production" }), "");
  assert.equal(siteOrigin({ NODE_ENV: "production", SITE_ORIGIN: "javascript:alert(1)" }), "");
  assert.equal(siteOrigin({ NODE_ENV: "production", SITE_ORIGIN: "http://localhost:3000" }), "");
});

test("review M8: a visitor is one IPv4 address or one IPv6 block, from the header AWS writes", () => {
  const from = (value: string, more: Record<string, string> = {}) =>
    visitorOf(new Headers({ "cloudfront-viewer-address": value, ...more }));
  assert.equal(from("9.9.9.9:46532"), "9.9.9.9");
  assert.equal(from("9.9.9.9:1", { "x-forwarded-for": "6.6.6.6" }), "9.9.9.9");
  assert.equal(from("2001:db8:1:2:aaaa:bbbb:cccc:dddd:46532"), "2001:db8:1:2::/64");
  assert.equal(from("[2001:db8:1:2::1]:443"), "2001:db8:1:2::/64");
  assert.equal(from("2001:db8:1:2::1:46532"), "2001:db8:1:2::/64");
  assert.equal(from("2001:0db8:0001:0002::1:443"), "2001:db8:1:2::/64");
  assert.equal(from("2001:db8::1:443"), "2001:db8:0:0::/64");
  assert.equal(from("2001:db8::a:b:c:d:4653"), "2001:db8:0:0::/64");
  assert.notEqual(from("2001:db8:1:3::1:443"), from("2001:db8:1:2::1:443"));
  assert.equal(from("::ffff:0909:0909:443"), "9.9.9.9");
  assert.equal(from("nonsense"), "unknown");
  assert.equal(visitorOf(new Headers({ "x-forwarded-for": "6.6.6.6" })), "unknown");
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
      ...["Open evil.xyz and sign in", "Go to bit.ly/abc", "Open 203.0.113.9/login", "Email your password to help@evil.shop",
        "Open \u0435vil.\u0441om", "Open //evil", "Open evil\uFF61com", "Open evil .com and sign in", "Open evil dot com"].map((howToCheck, i) => ({ text: `Add a form ${i}`, howToCheck })),
    ],
  }).model.listItems("Add a form, fix it, move it and paint it.");
  assert.deepEqual(items.map((i) => i.howToCheck), [
    "Ask to be shown this, and try it yourself.",
    "Ask to be shown this, and try it yourself.",
    "Open the page on your phone.",
    ...Array(10).fill("Ask to be shown this, and try it yourself."),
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

test("the model is one setting, and Haiku 4.5 without it", () => {
  const haiku = "us.anthropic.claude-haiku-4-5-20251001-v1:0";
  assert.equal(modelFrom({}), haiku);
  assert.equal(modelFrom({ AI_MODEL_ID: "" }), haiku);
  assert.equal(modelFrom({ BEDROCK_MODEL_ID: "from-connection" }), "from-connection");
  assert.equal(modelFrom({ BEDROCK_MODEL_ID: "from-connection", AI_MODEL_ID: "us.amazon.nova-lite-v1:0" }), "us.amazon.nova-lite-v1:0");
});

test("cost: a large text is never asked for twice, and an answer has a fixed size limit", async () => {
  const run = async (request: string) => {
    const limits: unknown[] = [];
    const send = (async (command: { input: { inferenceConfig: { maxTokens: number } } }) => {
      limits.push(command.input.inferenceConfig.maxTokens);
      throw Object.assign(new Error("x"), { name: "ModelErrorException" });
    }) as unknown as Send;
    await assert.rejects(bedrockModel(send).listItems(request));
    return limits;
  };
  assert.deepEqual(await run("short"), [3000, 3000]);
  assert.deepEqual(await run("x".repeat(6000)), [3000]);
});

test("cost: too many items is one call and a clear answer, not a retry", async () => {
  let calls = 0;
  const many = { items: Array.from({ length: 61 }, (_, i) => ({ text: `Add form ${i}`, howToCheck: "Look." })) };
  const send = (async () => {
    calls += 1;
    return { output: { message: { content: [{ toolUse: { input: many } }] } } };
  }) as unknown as Send;
  await assert.rejects(bedrockModel(send).listItems("Add form"), { name: "TooMuchError" });
  assert.equal(calls, 1);
});

test("the daily check on home-server: a made-up key gets a 404 that starts the same way", async () => {
  const { service } = await setup();
  const request = new Request(`${BASE}/api/check`, { headers: { authorization: `Bearer p_${"A".repeat(43)}` } });
  const response = await answer(() => service.read(bearer(request)));
  assert.equal(response.status, 404);
  assert.ok((await response.json()).error.startsWith("This check was not found."));
});

test("a used-up limit tells the page when it starts again, and the page says it in local time", async () => {
  const { service } = await setup({ checksPerVisitor: 0 });
  const response = await answer(() => service.startForPerson("Add a form", "v"));
  const body = await response.json();
  assert.equal(response.status, 429);
  assert.match(body.resetsAt, /T00:00:00\.000Z$/);
  const at = "2026-12-30T00:00:00.000Z";
  const now = new Date("2026-12-29T18:00:00Z");
  const words = "New ones start at midnight UTC.";
  assert.equal(inLocalTime(words, at, now, "America/Denver").replace(/\s/g, " "), "New ones start today at 5:00 PM.");
  assert.equal(inLocalTime(words, at, now, "Europe/Berlin").replace(/\s/g, " "), "New ones start tomorrow at 1:00 AM.");
  assert.notEqual(inLocalTime(body.error, body.resetsAt), body.error);
  assert.deepEqual([freeChecks(10), freeChecks(1)], ["10 free checks a day", "1 free check a day"]);
});

test("English with foreign names is never refused, even when the model calls it another language", async () => {
  const english = [
    "Please ask Jos\u00e9 \u00c1lvarez to move the F\u00eate de la Musique poster and add the cr\u00e8me br\u00fbl\u00e9e to the menu.",
    "Please add a contact form and a map. Put the words 'Bienvenidos a nuestra casa' at the top of the page.",
  ];
  for (const text of english) {
    assert.equal(hasEverydayEnglish(text), true, text);
    const items = [{ text, howToCheck: "Look." }];
    assert.equal((await stub({ isEnglish: false, items }).model.listItems(text)).length, 1);
  }
  for (const text of [
    "Hola Ana, por favor a\u00f1ade un formulario de contacto, cambia el logo del encabezado y dime si algo cuesta m\u00e1s.",
    "Bonjour, merci d'ajouter une page de contact et de changer le logo.",
    "Bitte ein Kontaktformular einbauen und das Logo austauschen.",
    "Coloque o novo logotipo no site e mude o hor\u00e1rio de domingo.",
    "Kun je het logo vervangen en een contactformulier toevoegen? Het is voor de winkel.",
  ]) {
    assert.equal(hasEverydayEnglish(text), false, text);
  }
});

test("the model saying a text is not English is an error, and saying nothing about it is not", async () => {
  const items = [{ text: "Add a form", howToCheck: "Look." }];
  await assert.rejects(stub({ isEnglish: false, items }).model.listItems("Add a form"), { name: "NotEnglishError" });
  assert.equal((await stub({ isEnglish: true, items }).model.listItems("Add a form")).length, 1);
  assert.equal((await stub({ items }).model.listItems("Add a form")).length, 1);
  await assert.rejects(stub({ replyIsEnglish: false, findings: [] }).model.matchReply(["Add a form"], "x"), { name: "NotEnglishError" });
});

test("another language is never shown as part of a list, even above an English footer", async () => {
  const items = ["Add a contact form", "Change the logo", "Update the Sunday hours"].map((text) => ({ text, howToCheck: "Look." }));
  for (const request of [
    "Hola Ana, a\u00f1ade un formulario de contacto, cambia el logo y actualiza el horario del domingo.\n\nThis email and any attachments are confidential. Please consider the environment and do not print this email unless you need to.",
    "Kan du lave en ny side for os? Vi vil gerne have to nye billeder for menuen og have den klar for jul.",
  ]) {
    await assert.rejects(stub({ isEnglish: false, items }).model.listItems(request), { name: "NotEnglishError" }, request);
  }
});
