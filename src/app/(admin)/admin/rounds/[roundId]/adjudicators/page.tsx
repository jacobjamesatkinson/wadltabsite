import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { loadAllocationData } from "@/lib/adjudicators/load";
import { RoundStepNav } from "../round-step-nav";
import { AllocationGrid } from "./allocation-grid";

const DRAW_STATUS_LABELS: Record<string, string> = {
  none: "No draw",
  draft: "Draft",
  published: "Published",
};

export default async function RoundAdjudicatorsPage({
  params,
  searchParams,
}: {
  params: Promise<{ roundId: string }>;
  searchParams: Promise<{ venue?: string; debate?: string }>;
}) {
  const { roundId } = await params;
  const { venue: venueParam, debate: debateParam } = await searchParams;
  const round = await db.query.rounds.findFirst({
    where: (t, { eq: e }) => e(t.id, roundId),
  });
  if (!round) notFound();
  if (round.drawStatus === "none") redirect(`/admin/rounds/${roundId}/draw`);

  const data = await loadAllocationData(roundId);
  const debateVenue = data.venues.find((v) => v.cells.some((c) => c.debateId === debateParam));
  const venue =
    debateVenue ?? data.venues.find((v) => v.id === venueParam) ?? data.venues[0] ?? null;

  return (
    <div className="space-y-4">
      <RoundStepNav roundId={roundId} roundName={round.name} current="adjudicators" />

      {venue ? (
        <AllocationGrid
          data={data}
          venueId={venue.id}
          isAdmin
          initialDebateId={debateVenue ? debateParam : undefined}
          statusLabel={DRAW_STATUS_LABELS[round.drawStatus] ?? round.drawStatus}
          nextHref={`/admin/rounds/${roundId}/display`}
          venueLinks={Object.fromEntries(
            data.venues.map((v) => [v.id, `/admin/rounds/${roundId}/adjudicators?venue=${v.id}`])
          )}
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          There are no debates to allocate yet.{" "}
          <Link href={`/admin/rounds/${roundId}/draw`} className="underline underline-offset-2">
            Create the draw first.
          </Link>
        </p>
      )}
    </div>
  );
}
