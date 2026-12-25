import { eq } from "drizzle-orm";
import { db } from "@/db";
import { divisions } from "@/db/schema";

export const UNASSIGNED_DIVISION = "unassigned";

export async function loadRecordDivisions(competitionId: string) {
  const rows = await db
    .select({
      id: divisions.id,
      name: divisions.name,
      sortOrder: divisions.sortOrder,
    })
    .from(divisions)
    .where(eq(divisions.competitionId, competitionId));

  return rows.sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
  );
}

export function recordDivisionTabs(
  divisionRows: { id: string; name: string }[],
  hasUnassigned: boolean
) {
  return hasUnassigned
    ? [...divisionRows, { id: UNASSIGNED_DIVISION, name: "No division" }]
    : divisionRows;
}
