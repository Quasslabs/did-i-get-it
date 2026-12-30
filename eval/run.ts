// Measures made-up pairs with known answers.
//   node eval/run.ts model <model id> <dollars per 1M in> <dollars per 1M out>   calls Bedrock from here
//   node eval/run.ts live <address>                                             uses the live website
//   node eval/run.ts replay <file>                                              judges saved answers again, no calls
// Settings in front: PAIRS=pairs-b picks another set. SAVE=<file> keeps the model's answers.
import { readFileSync, writeFileSync } from "node:fs";
import { judge, type Finding } from "../lib/labels.ts";
import { bedrockModel, type ListedItem, type Usage } from "../lib/model.ts";
import type { State } from "../lib/service.ts";
import type { Pair } from "./pairs.ts";
import { score, type Got } from "./score.ts";

const [mode, target, priceIn, priceOut] = process.argv.slice(2);
const { pairs } = (await import(`./${process.env.PAIRS ?? "pairs"}.ts`)) as { pairs: Pair[] };
const usage: Usage = { inputTokens: 0, outputTokens: 0 };

type Answer = { items: ListedItem[]; findings: Finding[] };
const saved: Record<string, Answer> = mode === "replay" ? JSON.parse(readFileSync(target, "utf8")) : {};

async function viaModel(pair: Pair): Promise<Got[]> {
  if (mode === "model") {
    const model = bedrockModel(undefined, target, usage);
    const items = await model.listItems(pair.request);
    const findings = await model.matchReply(items.map((i) => i.text), pair.reply);
    saved[pair.name] = { items, findings };
  }
  if (!saved[pair.name]) throw new Error("No saved answer.");
  const { items, findings } = saved[pair.name];
  const order = ["Not mentioned", "Only claimed", "Not finished", "Shown"];
  return items.map(({ text }, i) => {
    const mine = findings.filter((f) => f.id === i + 1);
    const verdict = (mine.length ? mine : [undefined])
      .map((f) => judge(text, f, pair.reply, items.map((i) => i.text)))
      .sort((a, b) => order.indexOf(b.label) - order.indexOf(a.label))[0];
    return { text, ...verdict };
  });
}

async function viaLive(pair: Pair): Promise<Got[]> {
  const call = async (path: string, method: string, key?: string, body?: unknown) => {
    const response = await fetch(target + path, {
      method,
      headers: { "content-type": "application/json", ...(key ? { authorization: `Bearer ${key}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) throw new Error(`${path} ${response.status} ${(await response.text()).slice(0, 200)}`);
    return response.json();
  };
  const { key } = await call("/api/checks", "POST", undefined, { request: pair.request });
  try {
    const state: State = await call("/api/check/reply", "POST", key, { reply: pair.reply });
    return state.items;
  } finally {
    await call("/api/check", "DELETE", key);
  }
}

const totals = { expected: 0, found: 0, listed: 0, shown: 0, falseShown: 0, rightLabel: 0, invented: 0, failed: 0 };
const running: Promise<Got[]>[] = [];
for (const [i, pair] of pairs.entries()) {
  // Four at a time. A failed one is reported when its turn comes.
  if (i >= 4) await running[i - 4].catch(() => {});
  running[i] = mode === "live" ? viaLive(pair) : viaModel(pair);
  running[i].catch(() => {});
}
for (const [i, pair] of pairs.entries()) {
  try {
    const got = await running[i];
    const s = score(pair, got);
    totals.expected += s.expected;
    totals.found += s.found;
    totals.listed += s.listed;
    totals.shown += s.shown;
    totals.falseShown += s.falseShown.length;
    totals.rightLabel += s.rightLabel;
    totals.invented += s.invented.length;
    console.log(`${i + 1}. ${pair.name}: found ${s.found}/${s.expected}, listed ${s.listed}, right label ${s.rightLabel}/${s.found}`);
    for (const m of s.missed) console.log(`     missed ${m}`);
    for (const x of s.invented) console.log(`     not asked for  ${x}`);
    for (const w of s.wrongLabels) console.log(`     label  ${w}`);
    for (const f of s.falseShown) console.log(`     FALSE SHOWN  ${f}`);
  } catch (error) {
    // A check that breaks finds nothing.
    totals.failed += 1;
    totals.expected += pair.items.length;
    console.log(`${i + 1}. ${pair.name}: FAILED ${(error as Error).message}`);
  }
}
const percent = (a: number, b: number) => `${((100 * a) / b).toFixed(1)}%`;
console.log(`\nItems found: ${totals.found}/${totals.expected} (${percent(totals.found, totals.expected)}), target 90%`);
console.log(`False "Shown": ${totals.falseShown} of ${totals.shown} shown, target 0`);
console.log(`Right label on found items: ${percent(totals.rightLabel, totals.found)}`);
console.log(`Items nobody asked for: ${totals.invented}`);
console.log(`Listed ${totals.listed} items. Checks that failed: ${totals.failed}`);
if (mode === "model") {
  if (process.env.SAVE) writeFileSync(process.env.SAVE, JSON.stringify(saved, null, 1));
  const cost = (usage.inputTokens * Number(priceIn) + usage.outputTokens * Number(priceOut)) / 1e6;
  console.log(`Tokens ${usage.inputTokens} in, ${usage.outputTokens} out. Cost $${cost.toFixed(4)}, per check $${(cost / pairs.length).toFixed(5)}`);
}
