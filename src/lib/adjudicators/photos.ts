import { db } from "@/db";
import { adjudicatorPhotos } from "@/db/schema";

/** Photo address by adjudicator ID. The version changes with each upload, so browsers can cache. */
export async function loadPhotoUrls(): Promise<Map<string, string>> {
  const rows = await db
    .select({ id: adjudicatorPhotos.adjudicatorId, updatedAt: adjudicatorPhotos.updatedAt })
    .from(adjudicatorPhotos);
  return new Map(
    rows.map((r) => [r.id, `/api/adjudicators/${r.id}/photo?v=${r.updatedAt.getTime()}`])
  );
}
