import { drizzle } from "drizzle-orm/postgres-js";
import postgres, { type Sql } from "postgres";
import { sql } from "drizzle-orm";
import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL_POOLED ||
  process.env.DATABASE_URL ||
  "postgresql://postgres:postgres@localhost:5432/lostnfound";

const isServerless = Boolean(process.env.VERCEL);

// Disable prepare for PgBouncer / Neon transaction pooler compatibility and tune connection reuse
export const client: Sql = postgres(connectionString, {
  prepare: false,
  max: isServerless ? 5 : 15,
  idle_timeout: 20,
  connect_timeout: 10,
});
export const db = drizzle(client, { schema });
export { schema };

/**
 * Verifies database connectivity via lightweight SELECT 1 query.
 */
export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    await db.execute(sql`SELECT 1`);
    return true;
  } catch (error) {
    console.error("[DB Healthcheck Error]:", error);
    return false;
  }
}
