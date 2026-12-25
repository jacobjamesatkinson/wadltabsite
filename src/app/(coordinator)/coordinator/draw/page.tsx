import { EmptyNote } from "@/components/empty-note";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { institutions } from "@/db/schema";
import { PublicDrawListings } from "@/app/public/draw/public-draw-listings";
import { PageHeader } from "@/components/page-header";
import { requireAuth } from "@/lib/auth/session";
import { institutionIdsFor } from "@/lib/permissions";
import { cookies } from "next/headers";
import { loadPublicDrawData } from "@/lib/public-draw";
import { DRAW_PREFS_COOKIE, parseDrawPrefs } from "@/lib/draw-prefs";

export default async function CoordinatorDrawPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const ctx = await requireAuth();
  const ids = institutionIdsFor(ctx);
  const [institutionRows, { rows, roundMenus }, jar] = await Promise.all([
    ids.length > 0
      ? db.select().from(institutions).where(inArray(institutions.id, ids))
      : Promise.resolve([]),
    loadPublicDrawData(),
    cookies(),
  ]);
  const prefs = parseDrawPrefs(jar.get(DRAW_PREFS_COOKIE)?.value);
  const lockedInstitutions = institutionRows.map((i) => i.name);

  return (
    <div className="space-y-6">
      <PageHeader title="Institution draw" description="Published debates for your institutions" />
      {lockedInstitutions.length === 0 ? (
        <EmptyNote>No institutions are linked to your account</EmptyNote>
      ) : (
        <PublicDrawListings
          rows={rows}
          roundMenus={roundMenus}
          currentRound={sp.round}
          roundBasePath="/coordinator/draw"
          lockedInstitutions={lockedInstitutions}
          prefs={prefs}
        />
      )}
    </div>
  );
}
