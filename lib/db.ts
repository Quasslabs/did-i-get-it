import { createDatabaseConnector } from "@aws-amplifygen3/db-js";
import pg from "pg";

export type Row = Record<string, unknown>;
export type Query = <T extends Row = Row>(sql: string, params?: unknown[]) => Promise<T[]>;

export interface Db {
  query: Query;
  // Everything inside happens, or none of it does.
  transaction<T>(work: (query: Query) => Promise<T>): Promise<T>;
}

let pool: Promise<pg.Pool> | undefined;

function getPool(): Promise<pg.Pool> {
  pool ??= (async () => {
    const config = await createDatabaseConnector().pgConfig();
    const made = new pg.Pool({
      ...config,
      max: 4,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 20_000,
      statement_timeout: 10_000,
    });
    made.on("error", (error) => console.error("idle database connection failed", error.message));
    return made;
  })().catch((error) => {
    pool = undefined;
    throw error;
  });
  return pool;
}

export const liveDb: Db = {
  async query<T extends Row>(sql: string, params: unknown[] = []) {
    return (await (await getPool()).query(sql, params)).rows as T[];
  },
  async transaction(work) {
    const client = await (await getPool()).connect();
    let broken = false;
    try {
      await client.query("begin");
      const result = await work(
        async <T extends Row>(sql: string, params: unknown[] = []) => (await client.query(sql, params)).rows as T[],
      );
      await client.query("commit");
      return result;
    } catch (error) {
      await client.query("rollback").catch(() => {
        broken = true;
      });
      throw error;
    } finally {
      client.release(broken);
    }
  },
};
