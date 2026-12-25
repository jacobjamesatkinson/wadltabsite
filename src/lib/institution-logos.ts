import { db } from "@/db";
import { institutionLogos } from "@/db/schema";

/** Logo address by institution ID. The version changes with each upload, so browsers can cache. */
export async function loadLogoUrls(): Promise<Map<string, string>> {
  const rows = await db
    .select({ id: institutionLogos.institutionId, updatedAt: institutionLogos.updatedAt })
    .from(institutionLogos);
  return new Map(
    rows.map((r) => [r.id, `/api/institutions/${r.id}/logo?v=${r.updatedAt.getTime()}`])
  );
}
