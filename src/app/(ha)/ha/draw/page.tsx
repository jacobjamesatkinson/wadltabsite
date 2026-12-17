import { RoundNav } from "@/components/round-nav";
import { EmptyNote } from "@/components/empty-note";
import { Card } from "@/components/antd";
import { LinkTabs } from "@/components/link-tabs";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { rounds, venues } from "@/db/schema";
import { AllocationGrid } from "@/app/(admin)/admin/rounds/[roundId]/adjudicators/allocation-grid";
import { requireAuth } from "@/lib/auth/session";
import { canManageVenue } from "@/lib/permissions";
import { PageHeader } from "@/components/page-header";
import { loadAllocationData } from "@/lib/adjudicators/load";
import { formatDisplayDate, formatLocalDate, venueDebateDate } from "@/lib/roster/dates";
import { cn } from "@/lib/utils";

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
  const venueRows = await db.select().from(venues);
  const venueMeta = new Map(venueRows.map((v) => [v.id, v]));

  const venuesSorted = data
    ? [...data.venues].sort((a, b) => {
        const da = venueDebateDate(active!.date, a.rosterDay);
        const db_ = venueDebateDate(active!.date, b.rosterDay);
        const aSort = da ? formatLocalDate(da) : "9999-99-99";
        const bSort = db_ ? formatLocalDate(db_) : "9999-99-99";
        return (
          aSort.localeCompare(bSort) || a.name.localeCompare(b.name, undefined, { numeric: true })
        );
      })
    : [];

  const selected = venuesSorted.find((v) => v.id === venueParam) ?? venuesSorted[0] ?? null;

  const selectedDate = selected ? venueDebateDate(active!.date, selected.rosterDay) : null;
  const selectedSubtitle = [
    selectedDate ? formatDisplayDate(selectedDate) : null,
    selected ? venueMeta.get(selected.id)?.address?.trim() : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const venueHref = (venueId: string) => `/ha/draw?round=${active!.id}&venue=${venueId}`;

  const allocated = data
    ? data.venues.reduce(
        (sum, v) => sum + v.cells.filter((c) => c.assignments.length > 0).length,
        0
      )
    : 0;
  const total = data ? data.venues.reduce((sum, v) => sum + v.cells.length, 0) : 0;

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
      <RoundNav
        label="Draw by round"
        emptyText="No rounds yet"
        rounds={withDraw.map(({ id, name }) => ({ id, name }))}
        activeRoundId={active?.id ?? null}
        links={Object.fromEntries(withDraw.map(({ id }) => [id, `/ha/draw?round=${id}`]))}
      />

      <div className="space-y-6">
        <PageHeader
          title={active ? `${active.name} allocations` : "Draw & assignments"}
          description={
            active
              ? `${total} room${total === 1 ? "" : "s"} · ${allocated} allocated · ${data?.adjudicators.length ?? 0} adjudicators — same allocation tools as admin`
              : "Create a draw before assigning adjudicators."
          }
        />

        {!active || !data ? (
          <EmptyNote>No rounds with a draw yet</EmptyNote>
        ) : venuesSorted.length === 0 ? (
          <EmptyNote>There are no debates to allocate in this round.</EmptyNote>
        ) : (
          <>
            <LinkTabs
              ariaLabel="Venues"
              activeHref={selected ? venueHref(selected.id) : undefined}
              items={venuesSorted.map((v) => {
                const done = v.cells.filter((c) => c.assignments.length > 0).length;
                return {
                  href: venueHref(v.id),
                  label: (
                    <>
                      {v.name}{" "}
                      <span
                        className={cn(
                          "text-xs tabular-nums",
                          done === v.cells.length ? "text-emerald-700" : "text-muted-foreground"
                        )}
                      >
                        {done}/{v.cells.length}
                      </span>
                    </>
                  ),
                };
              })}
            />

            {selected ? (
              <Card
                title={
                  <div className="py-3">
                    <h2 className="text-lg font-semibold">{selected.name}</h2>
                    {selectedSubtitle ? (
                      <p className="text-sm font-normal whitespace-normal text-muted-foreground">
                        {selectedSubtitle}
                      </p>
                    ) : null}
                  </div>
                }
              >
                <AllocationGrid data={data} venueId={selected.id} />
              </Card>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
