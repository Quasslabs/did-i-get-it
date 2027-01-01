import { createHash, createHmac, randomBytes } from "node:crypto";
import type { Db, Query, Row } from "./db.ts";
import { judge, judgeReport, prepare, type Finding, type Label, type ReportStatus } from "./labels.ts";
import { LIMITS } from "./limits.ts";
import { hasEverydayEnglish, NotEnglishError, TooMuchError, type ListedItem, type Model } from "./model.ts";
import { codeFor, firstSaved, savedOrNew, trimLines, type Saved } from "./reuse.ts";
import { ENGLISH_ONLY, ENGLISH_ONLY_REPLY, followUp, freeChecks, RESET_WORDS, updateLine } from "./words.ts";

// CHECKS_PER_DAY and CHECKS_PER_VISITOR count whole checks, a request and one reply. They are
// kept as readings, two for each check, so 200 checks a day is 400 readings however they are used.
export type Settings = { pasting: boolean; checksPerDay: number; checksPerVisitor: number };

export function settingsFromEnv(env: Record<string, string | undefined> = process.env): Settings {
  const whole = (value: string | undefined, otherwise: number) => {
    if (value === undefined || value === "") return otherwise;
    // A setting that cannot be read closes the door instead of opening it.
    return /^\d{1,6}$/.test(value) ? Number(value) : 0;
  };
  return {
    pasting: env.PASTING === "on",
    checksPerDay: whole(env.CHECKS_PER_DAY, 200),
    checksPerVisitor: whole(env.CHECKS_PER_VISITOR, 10),
  };
}

// What a page may promise one visitor. Never more than there is for everyone.
export const checksToPromise = (s: Settings) => Math.min(s.checksPerVisitor, s.checksPerDay);

export type Role = "person" | "viewer" | "agent";
export type Item = {
  n: number;
  text: string;
  label: Label;
  checked: boolean;
  quote: string | null;
  note: string | null;
  source: "reply" | "ai" | null;
  howToCheck: string;
  ask: string | null;
};
export type State = {
  role: Role;
  startedBy: "person" | "ai";
  request: string;
  reply: string | null;
  createdAt: string;
  expiresAt: string;
  finished: boolean;
  update: string;
  items: Item[];
  canCheck: boolean;
  canDelete: boolean;
  keys?: { view: string; agent: string };
};

export class ServiceError extends Error {
  readonly status: number;
  // When a used-up limit starts again, so a page can show it in the visitor's own time.
  readonly resetsAt?: string;
  constructor(status: number, message: string, resetsAt?: string) {
    super(message);
    this.status = status;
    this.resetsAt = resetsAt;
  }
}

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
// The person's key gives the AI's key, and the AI's key gives the viewing key. It does not work
// the other way round, so nobody can climb from a shared link to a stronger one.
const derive = (from: string, prefix: "v" | "a") =>
  `${prefix}_${createHmac("sha256", from).update(prefix).digest("base64url")}`;
const agentKey = (person: string) => derive(person, "a");
const viewKey = (agent: string) => derive(agent, "v");
const KEY = /^([pva])_[A-Za-z0-9_-]{43}$/;

type CheckRow = {
  id: string | number;
  started_by: "person" | "ai";
  request: string;
  reply: string | null;
  created_at: Date | string;
  expires_at: Date | string;
  finished_at: Date | string | null;
} & Row;

// Whoever started a check can delete it. A shared link never can, because it gets passed around.
const mayDelete = (role: Role, startedBy: "person" | "ai") =>
  role === (startedBy === "person" ? "person" : "agent");

const NOT_FOUND =
  "This check was not found. The link may be incomplete, or the check was deleted or is older than 30 days.";

// Mostly letters from another alphabet. Told apart here, before anything is spent. Languages
// that share our alphabet are told apart by the model.
export function otherAlphabet(value: string): boolean {
  const plain = value.normalize("NFKC").replace(/https?:\/\/\S+/gi, " ");
  const letters = plain.match(/\p{L}/gu) ?? [];
  const foreign = letters.filter((l) => !/\p{Script=Latin}/u.test(l)).length > letters.length / 2;
  // "Please translate this into English" above a Japanese text is still an English request.
  return foreign && !hasEverydayEnglish(plain);
}

const savedList: Saved<ListedItem[]> = async (query, code) => {
  const rows = await query<{ text: string; how_to_check: string; list_ms: number }>(
    `select i.text, i.how_to_check, c.list_ms from public.items i
     join (select id, list_ms from public.checks where list_code = $1 and expires_at > now() order by id limit 1) c
       on c.id = i.check_id
     order by i.n`,
    [code],
  );
  if (rows.length === 0) return undefined;
  return { value: rows.map((r) => ({ text: r.text, howToCheck: r.how_to_check })), tookMs: rows[0].list_ms };
};

const savedReading: Saved<Finding[]> = async (query, code) => {
  const [row] = await query<{ findings: string; took_ms: number }>(
    `select r.findings, r.took_ms from public.readings r join public.checks c on c.id = r.check_id
     where r.code = $1 and c.expires_at > now() order by c.id limit 1`,
    [code],
  );
  return row && { value: JSON.parse(row.findings), tookMs: row.took_ms };
};

const LATER_REPLY = "\n\n[Later reply]\n\n";

function text(value: unknown, what: string, max: number): string {
  if (typeof value !== "string" || value.trim() === "") throw new ServiceError(400, `Add ${what} first.`);
  if (value.length > max) {
    throw new ServiceError(413, `That is too long. The limit is ${max.toLocaleString("en-US")} characters.`);
  }
  // Invisible control characters and broken halves of characters mean nothing to a reader and
  // cost up to six times more than letters. Tabs stay, and every kind of line break becomes one.
  const plain = trimLines(
    value
      .toWellFormed()
      .replace(/\r\n?|[\v\f]/g, "\n")
      .replace(/[\u0000-\u0008\u000e-\u001f\u007f]/g, ""),
  );
  if (plain === "") throw new ServiceError(400, `Add ${what} first.`);
  // Measured as it is sent, and as it reads with every sign written out in full: one Arabic
  // sign stands for eighteen letters.
  const bytes = Math.max(Buffer.byteLength(JSON.stringify(plain)), Buffer.byteLength(plain.normalize("NFKC")));
  if (bytes > LIMITS.textBytes) {
    throw new ServiceError(
      413,
      "That is too long for one check. Some alphabets reach the limit sooner. Split it into two and check each part.",
    );
  }
  return plain;
}

export function createService(db: Db, model: Model, settings: () => Settings = settingsFromEnv) {
  async function sweep() {
    await db.query("delete from public.checks where expires_at <= now()");
    await db.query("delete from public.usage where day < (now() at time zone 'utc')::date");
    await db.query("delete from public.day_salts where day < (now() at time zone 'utc')::date");
  }

  // Takes one reading from today's allowance, before any model call. A full check is two
  // readings, the request and the reply, so the limits are doubled here. Both counters move
  // together or not at all, and the limit is tested inside the same statement that adds one.
  async function takeOne(visitor: string) {
    const checksPerDay = settings().checksPerDay * 2;
    const checksPerVisitor = settings().checksPerVisitor * 2;
    const full = await db.transaction(async (query) => {
      await query(
        "insert into public.day_salts values ((now() at time zone 'utc')::date, $1) on conflict do nothing",
        [randomBytes(16).toString("hex")],
      );
      const [{ salt }] = await query<{ salt: string }>(
        "select salt from public.day_salts where day = (now() at time zone 'utc')::date",
      );
      const add = async (who: string, limit: number) =>
        limit > 0 &&
        (
          await query(
            `insert into public.usage as u (day, who, used) values ((now() at time zone 'utc')::date, $1, 1)
             on conflict (day, who) do update set used = u.used + 1 where u.used < $2 returning used`,
            [who, limit],
          )
        ).length === 1;
      if (!(await add(hash(`${salt}|${visitor}`), checksPerVisitor))) return "visitor";
      if (!(await add("total", checksPerDay))) throw new ServiceError(429, "total");
      return null;
    }).catch((error) => {
      if (error instanceof ServiceError) return "total";
      throw error;
    });
    if (!full) return;
    const next = new Date();
    next.setUTCHours(24, 0, 0, 0);
    const used =
      full === "visitor"
        ? `This internet connection has used its ${freeChecks(settings().checksPerVisitor, "for today")}.`
        : "Today's free checks for everyone are used up.";
    throw new ServiceError(429, `${used} New ones start ${RESET_WORDS}. The sample is always open.`, next.toISOString());
  }

  async function ask<T>(work: Promise<T>, tooMuch: string, notEnglish: string): Promise<T> {
    try {
      return await work;
    } catch (error) {
      // Name and status only. An error's message can quote the text that was pasted.
      if (error instanceof TooMuchError) {
        throw new ServiceError(422, tooMuch);
      }
      if (error instanceof NotEnglishError) throw new ServiceError(422, notEnglish);
      const e = error as { name?: string; $metadata?: { httpStatusCode?: number } };
      console.error("model call failed", e?.name, e?.$metadata?.httpStatusCode);
      throw new ServiceError(502, "We could not read that text just now. Please try again in a minute.");
    }
  }

  async function find(key: unknown, query: Query = db.query, lock = false): Promise<{ role: Role; row: CheckRow }> {
    const kind = typeof key === "string" ? KEY.exec(key)?.[1] : undefined;
    if (!kind) throw new ServiceError(404, NOT_FOUND);
    const [column, role] = (
      { p: ["person_hash", "person"], v: ["view_hash", "viewer"], a: ["agent_hash", "agent"] } as const
    )[kind as "p" | "v" | "a"];
    const [row] = await query<CheckRow>(
      `select * from public.checks where ${column} = $1 and expires_at > now()${lock ? " for update" : ""}`,
      [hash(key as string)],
    );
    if (!row) throw new ServiceError(404, NOT_FOUND);
    return { role, row };
  }

  async function state(role: Role, row: CheckRow, personKey?: string): Promise<State> {
    const rows = await db.query(
      "select * from public.items where check_id = $1 order by n",
      [row.id],
    );
    const items = rows.map((r) => {
      const label = r.label as Label;
      const checked = r.checked_at !== null;
      return {
        n: Number(r.n),
        text: String(r.text),
        label,
        checked,
        quote: r.quote as string | null,
        note: r.note as string | null,
        source: r.source as Item["source"],
        howToCheck: String(r.how_to_check),
        ask: checked ? null : followUp(String(r.text), label, r.quote as string | null),
      };
    });
    const reported = row.reply !== null || items.some((i) => i.source !== null) || row.finished_at !== null;
    return {
      role,
      startedBy: row.started_by,
      request: row.request,
      reply: row.reply,
      createdAt: new Date(row.created_at).toISOString(),
      expiresAt: new Date(row.expires_at).toISOString(),
      finished: row.finished_at !== null,
      update: updateLine(items, reported, role === "person"),
      items,
      canCheck: role === "person",
      canDelete: mayDelete(role, row.started_by),
      ...(personKey ? { keys: { view: viewKey(agentKey(personKey)), agent: agentKey(personKey) } } : {}),
    };
  }

  async function start(startedBy: "person" | "ai", request: unknown, visitor: string) {
    if (!settings().pasting) {
      throw new ServiceError(503, "New checks are switched off for now. You can still open the sample.");
    }
    const asked = text(request, "what you asked for", LIMITS.text);
    if (otherAlphabet(asked)) throw new ServiceError(422, ENGLISH_ONLY);
    await sweep();
    await takeOne(visitor);
    const code = codeFor(model.version, "list", asked);
    const answer = await savedOrNew(db.query, code, savedList, () =>
      ask(
        model.listItems(asked),
        "That asks for more things than one check can hold. Split it into two and check each part.",
        ENGLISH_ONLY,
      ),
    );
    if (answer.value.length === 0) {
      throw new ServiceError(422, "We could not find anything being asked for in that text. Paste the message where you asked for the work.");
    }
    const person = `p_${randomBytes(32).toString("base64url")}`;
    const agent = agentKey(person);
    const view = viewKey(agent);
    const items = await db.transaction(async (query) => {
      const { value: items, tookMs } = await firstSaved(query, code, answer, savedList);
      const [{ id }] = await query<{ id: string }>(
        `insert into public.checks (person_hash, view_hash, agent_hash, started_by, request, list_code, list_ms)
         values ($1, $2, $3, $4, $5, $6, $7) returning id`,
        [hash(person), hash(view), hash(agent), startedBy, asked, code, tookMs],
      );
      await query(
        `insert into public.items (check_id, n, text, how_to_check)
         select $1, t.n, t.text, t.tip from unnest($2::int[], $3::text[], $4::text[]) as t (n, text, tip)`,
        [id, items.map((_, i) => i + 1), items.map((i) => i.text), items.map((i) => i.howToCheck)],
      );
      return items;
    });
    return { person, view, agent, items: items.map((item, i) => ({ item: i + 1, text: item.text })) };
  }

  return {
    async startForPerson(request: unknown, visitor: string) {
      const { person } = await start("person", request, visitor);
      return { key: person };
    },

    // The person's key is made and thrown away here, so an AI never holds the one key that can
    // set "You checked it".
    async startForAgent(request: unknown, visitor: string) {
      const { view, agent, items } = await start("ai", request, visitor);
      return { key: agent, view, items };
    },

    async read(key: unknown): Promise<State> {
      const { role, row } = await find(key);
      await db.query("delete from public.checks where expires_at <= now()");
      return state(role, row, role === "person" ? (key as string) : undefined);
    },

    async pasteReply(key: unknown, reply: unknown, visitor: string): Promise<State> {
      if (!settings().pasting) throw new ServiceError(503, "Pasting is switched off for now.");
      const said = text(reply, "the reply you got", LIMITS.text);
      if (otherAlphabet(said)) throw new ServiceError(422, ENGLISH_ONLY_REPLY);
      const { role, row } = await find(key);
      if (role !== "person") throw new ServiceError(403, "Only the person who started this check can add a reply.");
      const [taken] = await db.query<{ reply_reads: number }>(
        "update public.checks set reply_reads = reply_reads + 1 where id = $1 and reply_reads < $2 returning reply_reads",
        [row.id, LIMITS.repliesPerCheck],
      );
      if (!taken) throw new ServiceError(429, `A check can read ${LIMITS.repliesPerCheck} replies. Start a new check to go on.`);
      try {
        await takeOne(visitor);
      } catch (error) {
        await db.query("update public.checks set reply_reads = reply_reads - 1 where id = $1", [row.id]);
        throw error;
      }

      const items = await db.query<{ n: number; text: string }>(
        "select n, text from public.items where check_id = $1 order by n",
        [row.id],
      );
      const list = items.map((i) => i.text);
      const code = codeFor(model.version, "match", list, said);
      const answer = await savedOrNew(db.query, code, savedReading, () =>
        ask(
          model.matchReply(list, said),
          "That reply covers more than we can compare at once. Paste it in two parts, one after the other.",
          ENGLISH_ONLY_REPLY,
        ),
      );
      const findings = await db.transaction(async (query) => {
        const { value, tookMs } = await firstSaved(query, code, answer, savedReading);
        // An answer that skips an item is used once, for this check, and not saved.
        if (code && items.every((_, i) => value.some((f) => f.id === i + 1))) {
          // Nothing is saved when the check was deleted while the model was reading.
          await query(
            `insert into public.readings (check_id, code, findings, took_ms)
             select id, $2, $3, $4 from public.checks where id = $1 for key share
             on conflict do nothing`,
            [row.id, code, JSON.stringify(value), tookMs],
          );
        }
        return value;
      });
      const byItem = new Map<number, Finding[]>();
      for (const f of findings) {
        const mine = byItem.get(f.id) ?? [];
        if (mine.length < 3) byItem.set(f.id, [...mine, f]);
      }
      // The model sometimes answers twice for one item. The most useful readable answer counts.
      // All of this is done before the database transaction opens.
      const order: Label[] = ["Not mentioned", "Only claimed", "Not finished", "Shown"];
      const prepared = prepare(said);
      const verdicts = items.map(
        (item, i) =>
          (byItem.get(i + 1) ?? [undefined])
            .map((f) => judge(item.text, f, prepared, list))
            .sort((a, b) => order.indexOf(b.label) - order.indexOf(a.label))[0],
      );

      await db.transaction(async (query) => {
        await query(
          "update public.checks set reply = case when reply is null then $2::text else reply || $3::text || $2::text end where id = $1",
          [row.id, said, LATER_REPLY],
        );
        for (const [i, item] of items.entries()) {
          const verdict = verdicts[i];
          // A later reply adds to earlier ones. Silence or a bare claim takes nothing away.
          if (verdict.label === "Not mentioned") continue;
          await query(
            `update public.items set label = $3::text, quote = $4, note = null, source = 'reply'
             where check_id = $1 and n = $2 and checked_at is null and source is distinct from 'ai'
               and not ($3::text = 'Only claimed' and label = 'Shown')`,
            [row.id, item.n, verdict.label, verdict.quote],
          );
        }
      });
      return this.read(key);
    },

    // `seen` is what the person had in front of them. If an AI changed the item in the
    // meantime, the tick is refused, so it can never land on something they did not see.
    async setChecked(key: unknown, n: unknown, checked: unknown, seen?: unknown): Promise<State> {
      const { role, row } = await find(key);
      if (role !== "person") throw new ServiceError(403, "Only the person who started this check can do that.");
      const { label, quote, note } = (seen ?? {}) as { label?: unknown; quote?: unknown; note?: unknown };
      if (!Number.isInteger(n) || Math.abs(n as number) > 1000 || typeof checked !== "boolean" || typeof label !== "string") {
        throw new ServiceError(400, "Choose an item first.");
      }
      const done = await db.query(
        `update public.items set checked_at = case when $3::boolean then now() end
         where check_id = $1 and n = $2
           and (not $3::boolean or (label = $4 and quote is not distinct from $5 and note is not distinct from $6))
         returning n`,
        [row.id, n, checked, label, typeof quote === "string" ? quote : null, typeof note === "string" ? note : null],
      );
      if (done.length === 0) {
        throw new ServiceError(409, "This item changed while you were looking. Read it again, then tick it.");
      }
      return this.read(key);
    },

    async report(key: unknown, input: { item: number; status: ReportStatus; evidence?: string; note?: string }) {
      if (!settings().pasting) throw new ServiceError(503, "Reporting is switched off for now.");
      const evidence = input.evidence ? text(input.evidence, "evidence", LIMITS.evidence) : "";
      const note = input.note ? text(input.note, "a note", LIMITS.note) : "";
      const verdict = judgeReport(input.status, evidence, note);
      await db.transaction(async (query) => {
        const { role, row } = await find(key, query, true);
        if (role !== "agent") throw new ServiceError(403, "Use the AI key to report work.");
        if (row.finished_at) throw new ServiceError(409, "This report is closed. Nothing more can be added.");
        const [counted] = await query(
          "update public.checks set reports = reports + 1 where id = $1 and reports < $2 returning reports",
          [row.id, LIMITS.reportsPerCheck],
        );
        if (!counted) throw new ServiceError(429, "This check has had too many reports. Call finish_check.");
        const [saved] = await query(
          `update public.items set label = $3, quote = $4, note = $5, source = 'ai'
           where check_id = $1 and n = $2 and checked_at is null returning n`,
          [row.id, input.item, verdict.label, verdict.quote, note || null],
        );
        if (saved) return;
        const [there] = await query("select n from public.items where check_id = $1 and n = $2", [row.id, input.item]);
        throw there
          ? new ServiceError(409, "The person has already checked this item themselves.")
          : new ServiceError(404, "That item is not on the list. Call get_check to see the list.");
      });
      return { item: input.item, label: verdict.label };
    },

    async finish(key: unknown): Promise<{ state: State; view: string }> {
      const { role, row } = await find(key);
      if (role !== "agent") throw new ServiceError(403, "Use the AI key to finish a report.");
      await db.query("update public.checks set finished_at = coalesce(finished_at, now()) where id = $1", [row.id]);
      return { state: await this.read(key), view: viewKey(key as string) };
    },

    async remove(key: unknown): Promise<void> {
      const { role, row } = await find(key);
      if (!mayDelete(role, row.started_by)) {
        throw new ServiceError(
          403,
          row.started_by === "ai"
            ? "Only the AI that started this check can delete it, with its own key."
            : "Only the person who started this check can delete it.",
        );
      }
      await db.query("delete from public.checks where id = $1", [row.id]);
    },
  };
}

export type Service = ReturnType<typeof createService>;
