import { LinkButton } from "@/components/link-button";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { PageHeader } from "@/components/page-header";
import { loadAllocationData } from "@/lib/adjudicators/load";
import { LinkTabs } from "@/components/link-tabs";
import { RoundStepNav } from "../round-step-nav";
import { AllocationGrid } from "./allocation-grid";

export default async function RoundAdjudicatorsPage({
  params,
  searchParams,
}: {
  params: Promise<{ roundId: string }>;
  searchParams: Promise<{ venue?: string }>;
}) {
  const { roundId } = await params;
  const { venue: venueParam } = await searchParams;
  const round = await db.query.rounds.findFirst({
    where: (t, { eq: e }) => e(t.id, roundId),
  });
  if (!round) notFound();
  if (round.drawStatus === "none") redirect(`/admin/rounds/${roundId}/draw`);

  const data = await loadAllocationData(roundId);
  const venue = data.venues.find((v) => v.id === venueParam) ?? data.venues[0] ?? null;

  const venueHref = (id: string) => `/admin/rounds/${roundId}/adjudicators?venue=${id}`;
  const allocated = data.venues.reduce(
    (sum, v) => sum + v.cells.filter((c) => c.assignments.length > 0).length,
    0
  );
  const total = data.venues.reduce((sum, v) => sum + v.cells.length, 0);

  return (
    <div className="space-y-6">
      <RoundStepNav roundId={roundId} roundName={round.name} current="adjudicators" />
      <PageHeader
        title="Allocations"
        description={`${round.name} · ${total} room${total === 1 ? "" : "s"} · ${allocated} allocated · ${data.adjudicators.length} adjudicators`}
        actions={
          <>
            <LinkButton href={`/admin/rounds/${roundId}/matchups`}>Back to matchups</LinkButton>
            <LinkButton type="primary" href={`/admin/rounds/${roundId}/display`}>
              Next: Display
            </LinkButton>
          </>
        }
      />

      {data.venues.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          There are no debates to allocate yet.{" "}
          <Link href={`/admin/rounds/${roundId}/draw`} className="underline underline-offset-2">
            Create the draw first.
          </Link>
        </p>
      ) : (
        <>
          <LinkTabs
            ariaLabel="Venues"
            activeHref={venue ? venueHref(venue.id) : undefined}
            items={data.venues.map((v) => {
              const done = v.cells.filter((c) => c.assignments.length > 0).length;
              return { href: venueHref(v.id), label: `${v.name} ${done}/${v.cells.length}` };
            })}
          />
          {venue ? <AllocationGrid data={data} venueId={venue.id} /> : null}
        </>
      )}
    </div>
  );
}
