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
  // Started with a personal AI key, so it is on that person's private page.
  onPage: boolean;
  // What only the person may see. A check on a private page has no key to hand to an AI.
  keys?: { view: string; agent?: string };
};

export type PageCheck = {
  id: string;
  title: string;
  createdAt: string;
  finished: boolean;
  counts: Record<Label | "You checked it", number>;
};
export type Page = { keyWorks: boolean; keyExpiresAt: string; checks: PageCheck[] };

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

// Names the daily limit that was reached. Never leaves this file.
class FullError extends Error {}

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
// The person's key gives the AI's key, and the AI's key gives the viewing key. It does not work
// the other way round, so nobody can climb from a shared link to a stronger one.
const derive = (from: string, prefix: "v" | "a") =>
  `${prefix}_${createHmac("sha256", from).update(prefix).digest("base64url")}`;
const agentKey = (person: string) => derive(person, "a");
const viewKey = (agent: string) => derive(agent, "v");
// The link to share for a check on a private page. It is worked out again from the page's link each
// time the person opens the check, so it never has to be stored, and it gives nothing back.
const shareKey = (page: string, id: string | number) =>
  `v_${createHmac("sha256", page).update(`share ${id}`).digest("base64url")}`;
const KEY = /^([pva])_[A-Za-z0-9_-]{43}$/;

// A private page (o_) and its AI key (k_) are two separate random values, so neither gives the
// other. The page's link and a check's number together open that check as the person.
const secret = (prefix: string) => `${prefix}_${randomBytes(32).toString("base64url")}`;
const PAGE_KEY = /^o_[A-Za-z0-9_-]{43}$/;
const AI_KEY = /^k_[A-Za-z0-9_-]{43}$/;
const PAGE_CHECK = /^(o_[A-Za-z0-9_-]{43})\.([1-9]\d{0,14})$/;
// A page stays open while its key works or any of its checks is still open.
const PAGE_OPEN = `(p.key_expires_at > now() or exists
  (select 1 from public.checks o where o.page_id = p.id and o.expires_at > now()))`;
type PageRow = { id: string | number; key_expires_at: Date | string };

type CheckRow = {
  id: string | number;
  started_by: "person" | "ai";
  request: string;
  reply: string | null;
  created_at: Date | string;
  expires_at: Date | string;
  finished_at: Date | string | null;
  page_id: string | number | null;
} & Row;

// Whoever started a check can delete it. A check on a private page belongs to the person, even
// though their AI started it. A shared link never can, because it gets passed around.
const mayDelete = (role: Role, row: CheckRow) =>
  role === (row.started_by === "person" || row.page_id !== null ? "person" : "agent");

const NOT_FOUND =
  "This check was not found. The link may be incomplete, or the check was deleted or is older than 30 days.";
const PAGE_NOT_FOUND =
  "This private page was not found. The link may be incomplete, or the page was deleted or has closed.";
// One answer for every reason, so a guess learns nothing.
const BAD_AI_KEY =
  "This AI key does not work. It may be mistyped, replaced, out of date or deleted. " +
  'Send your key as "Authorization: Bearer k_...", or remove that header if you have no personal key.';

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

// A check that somebody else is changing or deleting right now is left for the next time, so this
// never waits for another request. Expired checks are refused everywhere, erased yet or not.
const ERASE_EXPIRED = `delete from public.checks where id in
  (select id from public.checks where expires_at <= now() for update skip locked)`;

export function createService(db: Db, model: Model, settings: () => Settings = settingsFromEnv) {
  async function sweep() {
    await db.query(ERASE_EXPIRED);
    // An hour late on purpose: a check started in a key's last second may not be visible here yet.
    await db.query(
      `delete from public.pages p where p.key_expires_at < now() - interval '1 hour' and not ${PAGE_OPEN}`,
    );
    await db.query("delete from public.usage where day < (now() at time zone 'utc')::date");
    await db.query("delete from public.day_salts where day < (now() at time zone 'utc')::date");
  }

  // Adds one to each of today's counters, and gives the name of the first one that is full. They
  // all move together or not at all, and the limit is tested inside the same statement that adds
  // one. `who` is stored as a one-way code that changes every day.
  async function take(counters: { name: string; who?: string; limit: number }[]): Promise<string | null> {
    return db
      .transaction(async (query) => {
        await query(
          "insert into public.day_salts values ((now() at time zone 'utc')::date, $1) on conflict do nothing",
          [randomBytes(16).toString("hex")],
        );
        const [{ salt }] = await query<{ salt: string }>(
          "select salt from public.day_salts where day = (now() at time zone 'utc')::date",
        );
        for (const { name, who, limit } of counters) {
          if (limit <= 0) throw new FullError(name);
          const added = await query(
            `insert into public.usage as u (day, who, used) values ((now() at time zone 'utc')::date, $1, 1)
             on conflict (day, who) do update set used = u.used + 1 where u.used < $2 returning used`,
            [who === undefined ? name : hash(`${salt}|${who}`), limit],
          );
          if (added.length === 0) throw new FullError(name);
        }
        return null;
      })
      .catch((error) => {
        if (error instanceof FullError) return error.message;
        throw error;
      });
  }

  function usedUp(message: string) {
    const next = new Date();
    next.setUTCHours(24, 0, 0, 0);
    return new ServiceError(429, message, next.toISOString());
  }

  // Takes one reading from today's allowance, before any model call. A full check is two
  // readings, the request and the reply, so the limits are doubled here. A reading made with a
  // personal AI key counts for the visitor as always, and for that key's page as well.
  async function takeOne(visitor: string, pageId?: string) {
    const { checksPerDay, checksPerVisitor } = settings();
    const limit = checksPerVisitor * 2;
    const full = await take([
      { name: "visitor", who: visitor, limit },
      ...(pageId === undefined ? [] : [{ name: "page", who: `page|${pageId}`, limit }]),
      { name: "total", limit: checksPerDay * 2 },
    ]);
    if (!full) return;
    const allowance = freeChecks(checksPerVisitor, "for today");
    const used =
      full === "visitor"
        ? `This internet connection has used its ${allowance}.`
        : full === "page"
          ? `This AI key has used its ${allowance}.`
          : "Today's free checks for everyone are used up.";
    throw usedUp(`${used} New ones start ${RESET_WORDS}. The sample is always open.`);
  }

  async function pageOfAiKey(aiKey: unknown, query: Query = db.query, lock = false): Promise<string> {
    const [page] =
      typeof aiKey === "string" && AI_KEY.test(aiKey)
        ? await query<PageRow>(
            `select * from public.pages where ai_hash = $1 and key_expires_at > now()${lock ? " for update" : ""}`,
            [hash(aiKey)],
          )
        : [];
    if (!page) throw new ServiceError(401, BAD_AI_KEY);
    return String(page.id);
  }

  async function findPage(key: unknown): Promise<PageRow> {
    const [page] =
      typeof key === "string" && PAGE_KEY.test(key)
        ? await db.query<PageRow>(`select * from public.pages p where p.page_hash = $1 and ${PAGE_OPEN}`, [hash(key)])
        : [];
    if (!page) throw new ServiceError(404, PAGE_NOT_FOUND);
    return page;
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
    const onPage = typeof key === "string" ? PAGE_CHECK.exec(key) : null;
    if (onPage) {
      const [row] = await query<CheckRow>(
        `select c.* from public.checks c join public.pages p on p.id = c.page_id
         where p.page_hash = $1 and c.id = $2 and c.expires_at > now()${lock ? " for update of c" : ""}`,
        [hash(onPage[1]), onPage[2]],
      );
      if (!row) throw new ServiceError(404, NOT_FOUND);
      return { role: "person", row };
    }
    // Said for anything that looks like such a key, working or not.
    if (typeof key === "string" && key.startsWith("k_")) {
      throw new ServiceError(403, "A personal AI key only starts checks. Use the key you got when this check was started.");
    }
    const kind = typeof key === "string" ? KEY.exec(key)?.[1] : undefined;
    if (!kind) throw new ServiceError(404, NOT_FOUND);
    const [matches, role] = (
      {
        p: ["person_hash = $1", "person"],
        v: ["(view_hash = $1 or share_hash = $1)", "viewer"],
        a: ["agent_hash = $1", "agent"],
      } as const
    )[kind as "p" | "v" | "a"];
    const [row] = await query<CheckRow>(
      `select * from public.checks where ${matches} and expires_at > now()${lock ? " for update" : ""}`,
      [hash(key as string)],
    );
    if (!row) throw new ServiceError(404, NOT_FOUND);
    return { role, row };
  }

  async function state(role: Role, row: CheckRow, keys?: State["keys"]): Promise<State> {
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
      canDelete: mayDelete(role, row),
      onPage: row.page_id !== null,
      ...(keys ? { keys } : {}),
    };
  }

  async function start(startedBy: "person" | "ai", request: unknown, visitor: string, aiKey?: string) {
    if (!settings().pasting) {
      throw new ServiceError(503, "New checks are switched off for now. You can still open the sample.");
    }
    const asked = text(request, "what you asked for", LIMITS.text);
    if (otherAlphabet(asked)) throw new ServiceError(422, ENGLISH_ONLY);
    const pageId = aiKey === undefined ? undefined : await pageOfAiKey(aiKey);
    await sweep();
    await takeOne(visitor, pageId);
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
    const person = secret("p");
    const agent = agentKey(person);
    const view = viewKey(agent);
    const items = await db.transaction(async (query) => {
      // The page comes first, then the lock on the answer, then the check. Nothing that holds an
      // answer's lock or a check ever waits for a page, so no two of these can wait for each other.
      // Looked up again and held: the key may have been replaced while the model was reading.
      const page = aiKey === undefined ? null : await pageOfAiKey(aiKey, query, true);
      const { value: items, tookMs } = await firstSaved(query, code, answer, savedList);
      const [{ id }] = await query<{ id: string }>(
        `insert into public.checks
           (person_hash, view_hash, agent_hash, started_by, request, page_id, list_code, list_ms)
         values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`,
        [hash(person), hash(view), hash(agent), startedBy, asked, page, code, tookMs],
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
    // set "You checked it". With a personal AI key the check goes on that person's private page,
    // and only the page's link can tick it.
    async startForAgent(request: unknown, visitor: string, aiKey?: string) {
      const { view, agent, items } = await start("ai", request, visitor, aiKey);
      return { key: agent, view, items };
    },

    async checkAiKey(aiKey: unknown): Promise<void> {
      await pageOfAiKey(aiKey);
    },

    async createPage(visitor: string) {
      if (!settings().pasting) throw new ServiceError(503, "New AI keys are switched off for now.");
      await sweep();
      const full = await take([
        { name: "visitor", who: `keys|${visitor}`, limit: LIMITS.keysPerVisitor },
        { name: "keys", limit: LIMITS.keysPerDay },
      ]);
      if (full) {
        const used =
          full === "keys"
            ? "Today's AI keys for everyone are used up."
            : `This internet connection has made its ${LIMITS.keysPerVisitor} AI keys for today.`;
        throw usedUp(`${used} You can make one again ${RESET_WORDS}.`);
      }
      const page = secret("o");
      const aiKey = secret("k");
      await db.query("insert into public.pages (page_hash, ai_hash) values ($1, $2)", [hash(page), hash(aiKey)]);
      return { page, aiKey };
    },

    async readPage(key: unknown): Promise<Page> {
      const page = await findPage(key);
      const labels: Label[] = ["Shown", "Only claimed", "Not finished", "Not mentioned"];
      const rows = await db.query(
        `select c.id, left(c.request, 300) as title, c.created_at, c.finished_at,
                ${labels.map((l) => `count(*) filter (where i.checked_at is null and i.label = '${l}') as "${l}"`).join(", ")},
                count(i.checked_at) as "You checked it"
         from public.checks c join public.items i on i.check_id = c.id
         where c.page_id = $1 and c.expires_at > now()
         group by c.id order by c.created_at desc, c.id desc`,
        [page.id],
      );
      return {
        keyWorks: new Date(page.key_expires_at) > new Date(),
        keyExpiresAt: new Date(page.key_expires_at).toISOString(),
        checks: rows.map((r) => {
          const title = String(r.title).replace(/\s+/g, " ").trim();
          return {
            id: String(r.id),
            title: title.length > 120 ? `${title.slice(0, 120).toWellFormed().trimEnd()}...` : title,
            createdAt: new Date(r.created_at as string).toISOString(),
            finished: r.finished_at !== null,
            counts: Object.fromEntries(
              [...labels, "You checked it" as const].map((l) => [l, Number(r[l])]),
            ) as PageCheck["counts"],
          };
        }),
      };
    },

    // The old key also gave out one key for each check it started. Those stop with it.
    async replaceAiKey(key: unknown) {
      const { id } = await findPage(key);
      const aiKey = secret("k");
      await db.transaction(async (query) => {
        const changed = await query(
          "update public.pages set ai_hash = $2, key_expires_at = now() + interval '30 days' where id = $1 returning id",
          [id, hash(aiKey)],
        );
        if (changed.length === 0) throw new ServiceError(404, PAGE_NOT_FOUND);
        // Not a one-way code of anything, so no key can ever match it.
        await query("update public.checks set agent_hash = 'replaced ' || id where page_id = $1 and expires_at > now()", [id]);
      });
      return { aiKey };
    },

    async deletePage(key: unknown): Promise<void> {
      const { id } = await findPage(key);
      await db.query("delete from public.pages where id = $1", [id]);
    },

    async read(key: unknown): Promise<State> {
      const { role, row } = await find(key);
      await db.query(ERASE_EXPIRED);
      if (role !== "person") return state(role, row);
      const person = key as string;
      if (row.page_id === null) return state(role, row, { view: viewKey(agentKey(person)), agent: agentKey(person) });
      const view = shareKey(person.split(".")[0], row.id);
      await db.query("update public.checks set share_hash = $2 where id = $1 and share_hash is null", [row.id, hash(view)]);
      return state(role, row, { view });
    },

    async pasteReply(key: unknown, reply: unknown, visitor: string): Promise<State> {
      if (!settings().pasting) throw new ServiceError(503, "Pasting is switched off for now.");
      const said = text(reply, "the reply you got", LIMITS.text);
      if (otherAlphabet(said)) throw new ServiceError(422, ENGLISH_ONLY_REPLY);
      const { role, row } = await find(key);
      if (role !== "person" || row.started_by !== "person") {
        throw new ServiceError(403, "Only the person who started this check can add a reply.");
      }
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
      await db.transaction(async (query) => {
        // Held until it is done, so a key that was just replaced can no longer finish anything.
        const { role, row } = await find(key, query, true);
        if (role !== "agent") throw new ServiceError(403, "Use the AI key to finish a report.");
        await query("update public.checks set finished_at = coalesce(finished_at, now()) where id = $1", [row.id]);
      });
      return { state: await this.read(key), view: viewKey(key as string) };
    },

    async remove(key: unknown): Promise<void> {
      const { role, row } = await find(key);
      if (!mayDelete(role, row)) {
        throw new ServiceError(
          403,
          row.page_id !== null
            ? "Only the person can delete this check, from their private page."
            : row.started_by === "ai"
              ? "Only the AI that started this check can delete it, with its own key."
              : "Only the person who started this check can delete it.",
        );
      }
      await db.query("delete from public.checks where id = $1", [row.id]);
    },
  };
}

export type Service = ReturnType<typeof createService>;
