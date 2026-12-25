import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { NumberedTable } from "@/db/schema";

/**
 * Next numbers for a table, e.g. "323". Each table counts from 1 and never reuses a number.
 * IDs of different tables overlap, so never mix them in one map or set.
 */
export async function nextIds(table: NumberedTable, count: number): Promise<string[]> {
  if (count === 0) return [];
  const rows = await db
    .select({ id: sql<string>`nextval(${`${table}_id_seq`}::text::regclass)::text` })
    .from(sql`generate_series(1, ${count}::int)`);
  return rows.map((r) => r.id);
}

export async function nextId(table: NumberedTable): Promise<string> {
  return (await nextIds(table, 1))[0]!;
}
