import { neon } from "@neondatabase/serverless"
import { drizzle } from "drizzle-orm/neon-http"
import * as schema from "./schema"
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core"

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>

export const dbConfigured = () => Boolean(process.env.DATABASE_URL)

let _db: Db | null = null
/** Lazy so `next build` works before the database is provisioned. */
export function getDb(): Db {
  if (!_db) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set")
    _db = drizzle(neon(process.env.DATABASE_URL), { schema }) as unknown as Db
  }
  return _db
}
export { schema }
