import { RoundNav } from "@/components/round-nav";
import { EmptyNote } from "@/components/empty-note";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { rounds } from "@/db/schema";
import { AllocationGrid } from "@/app/(admin)/admin/rounds/[roundId]/adjudicators/allocation-grid";
import { requireAuth } from "@/lib/auth/session";
import { canManageVenue, hasPermission } from "@/lib/permissions";
import { PageHeader } from "@/components/page-header";
import { loadAllocationData } from "@/lib/adjudicators/load";

export default async function HaDrawPage({
  searchParams,
}: {
  searchParams: Promise<{ round?: string; venue?: string }>;
}) {
  const { round: roundParam, venue: venueParam } = await searchParams;
  const roundRows = await db.select().from(rounds).orderBy(asc(rounds.number));
  const withDraw = roundRows.filter((r) => r.drawStatus !== "none");
  const active =
    withDraw.find((r) => r.id === roundParam) ??
    withDraw.find((r) => r.drawStatus === "published") ??
    withDraw[withDraw.length - 1] ??
    null;

  const ctx = await requireAuth();
  const data = active ? await loadAllocationData(active.id) : null;
  if (data) data.venues = data.venues.filter((v) => canManageVenue(ctx, v.id));
  const selected = data?.venues.find((v) => v.id === venueParam) ?? data?.venues[0] ?? null;

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
      <RoundNav
        label="Draw by round"
        emptyText="No rounds yet"
        rounds={withDraw.map(({ id, name }) => ({ id, name }))}
        activeRoundId={active?.id ?? null}
        links={Object.fromEntries(withDraw.map(({ id }) => [id, `/ha/draw?round=${id}`]))}
      />

      <div className="min-w-0 space-y-4">
        {!active || !data ? (
          <>
            <PageHeader title="Draw & assignments" />
            <EmptyNote>No rounds with a draw yet</EmptyNote>
          </>
        ) : !selected ? (
          <>
            <PageHeader title={`${active.name} allocations`} />
            <EmptyNote>There are no debates to allocate in this round.</EmptyNote>
          </>
        ) : (
          <>
            <p className="m-0 text-sm font-medium text-muted-foreground">{active.name}</p>
            <AllocationGrid
              data={data}
              venueId={selected.id}
              isAdmin={hasPermission(ctx, "admin:manage")}
              statusLabel={active.drawStatus === "published" ? "Published" : "Draft"}
              venueLinks={Object.fromEntries(
                data.venues.map((v) => [v.id, `/ha/draw?round=${active.id}&venue=${v.id}`])
              )}
            />
          </>
        )}
      </div>
    </div>
  );
}
