import { PGlite } from "@electric-sql/pglite"
import { drizzle } from "drizzle-orm/pglite"
import { migrate } from "drizzle-orm/pglite/migrator"
import * as schema from "../lib/db/schema"
import type { Db } from "../lib/db"
import type { ActorProfile } from "../lib/permissions"

export async function testDb(): Promise<Db> {
  const db = drizzle(new PGlite(), { schema })
  await migrate(db, { migrationsFolder: "./drizzle" })
  return db as unknown as Db
}
export const actorOf = (p: { id: string; accountId: string; kind: any; role: any }): ActorProfile => ({ id: p.id, accountId: p.accountId, kind: p.kind, role: p.role })
