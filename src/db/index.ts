import { drizzle } from "drizzle-orm/postgres-js";
import postgres, { type Sql } from "postgres";
import { sql } from "drizzle-orm";
import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL_POOLED ||
  process.env.DATABASE_URL ||
  "postgresql://postgres:postgres@localhost:5432/lostnfound";

// Disable prepare for PgBouncer / Neon transaction pooler compatibility
export const client: Sql = postgres(connectionString, { prepare: false });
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
