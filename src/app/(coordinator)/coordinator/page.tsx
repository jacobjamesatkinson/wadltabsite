import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { teams } from "@/db/schema";
import { PageHeader } from "@/components/page-header";
import { StatStrip } from "@/components/stat-strip";
import { StaticTable } from "@/components/static-table";
import { requireAuth } from "@/lib/auth/session";
import { institutionIdsFor } from "@/lib/permissions";

export default async function CoordinatorOverviewPage() {
  const ctx = await requireAuth();
  const instIds = institutionIdsFor(ctx);
  const institutions =
    instIds.length > 0
      ? await db.query.institutions.findMany({
          where: (t, { inArray: ia }) => ia(t.id, instIds),
        })
      : [];
  const teamRows =
    instIds.length > 0
      ? await db.select().from(teams).where(inArray(teams.institutionId, instIds))
      : [];

  return (
    <div className="space-y-6">
      <PageHeader title="Coordinator overview" />
      <StatStrip
        items={[
          { label: "Institutions", value: institutions.length },
          { label: "Teams", value: teamRows.length },
        ]}
      />
      <StaticTable
        ariaLabel="Your institutions"
        emptyText="No institutions are linked to your account."
        columns={[
          { title: "Institution" },
          { title: "Short name" },
          { title: "Teams", align: "end" },
        ]}
        rows={institutions.map((i) => ({
          key: i.id,
          cells: [
            i.name,
            i.shortName,
            teamRows.filter((t) => t.institutionId === i.id).length,
          ],
        }))}
      />
    </div>
  );
}
