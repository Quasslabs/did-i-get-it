import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import type { Db, Row } from "../lib/db.ts";
import type { Finding } from "../lib/labels.ts";
import type { Model } from "../lib/model.ts";
import { createService, type Settings } from "../lib/service.ts";

export async function memoryDb() {
  const pg = new PGlite();
  const folder = new URL("../migrations/", import.meta.url);
  for (const name of readdirSync(folder).sort()) await pg.exec(readFileSync(new URL(name, folder), "utf8"));
  const db: Db = {
    query: async <T extends Row>(sql: string, params: unknown[] = []) => (await pg.query<T>(sql, params)).rows,
    transaction: (work) =>
      pg.transaction((tx) =>
        work(async <T extends Row>(sql: string, params: unknown[] = []) => (await tx.query<T>(sql, params)).rows),
      ) as never,
  };
  return { pg, db };
}

export async function setup(options: Partial<Settings> & { items?: string[]; findings?: Finding[] } = {}) {
  const { pg, db } = await memoryDb();
  const settings: Settings = { pasting: true, checksPerDay: 200, checksPerVisitor: 100, ...options };
  const calls = { list: 0, match: 0 };
  const plan = {
    items: options.items ?? ["Add a contact form", "Make the logo link to the home page", "Change the phone number"],
    findings: options.findings ?? [],
    fail: false,
    // Something that happens while the model is reading.
    during: undefined as (() => Promise<unknown>) | undefined,
    // Answers are reused only for a model that says which version it is.
    version: undefined as string | undefined,
  };
  const model: Model = {
    get version() {
      return plan.version;
    },
    async listItems() {
      calls.list += 1;
      await plan.during?.();
      if (plan.fail) throw new Error("model down");
      return plan.items.map((text) => ({ text, howToCheck: "Look at it." }));
    },
    async matchReply() {
      calls.match += 1;
      if (plan.fail) throw new Error("model down");
      return plan.findings;
    },
  };
  return { pg, db, settings, calls, plan, service: createService(db, model, () => settings) };
}
