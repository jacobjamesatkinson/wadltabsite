import { StatStrip } from "@/components/stat-strip";
import { Button } from "@/components/antd";
import { LinkButton } from "@/components/link-button";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { PageHeader } from "@/components/page-header";
import { loadDrawView } from "@/lib/draw/view";
import { RoundStepNav } from "../round-step-nav";
import { DisplayActions } from "./display-actions";

export default async function RoundDisplayPage({
  params,
}: {
  params: Promise<{ roundId: string }>;
}) {
  const { roundId } = await params;
  const round = await db.query.rounds.findFirst({
    where: (t, { eq: e }) => e(t.id, roundId),
  });
  if (!round) notFound();

  const view = round.drawStatus === "none" ? null : await loadDrawView(roundId);
  const debates = view?.debates ?? [];
  const missingTeams = debates.filter((d) => !d.affirmative || !d.negative).length;
  const missingRooms = debates.filter((d) => !d.roomId).length;
  const missingAdjs = debates.filter((d) => d.adjudicators.length === 0).length;
  const isPublished = round.drawStatus === "published";

  const blockers: string[] = [];
  if (missingTeams > 0)
    blockers.push(`${missingTeams} room${missingTeams === 1 ? " is" : "s are"} missing a team`);

  return (
    <div className="space-y-6">
      <RoundStepNav roundId={roundId} roundName={round.name} current="display" />
      <PageHeader
        title="Display"
        description="Release the draw to the public board and role dashboards."
        actions={<LinkButton href={`/admin/rounds/${roundId}/results`}>Next: Results</LinkButton>}
      />

      <StatStrip
        items={[
          {
            label: "Status",
            value: round.drawStatus === "none" ? "No draw" : isPublished ? "Released" : "Draft",
          },
          { label: "Debates", value: debates.length },
          {
            label: "Without room",
            value: missingRooms,
            warn: missingRooms > 0,
            extra: missingRooms ? (
              <Link href={`/admin/rounds/${roundId}/matchups`}>Assign rooms</Link>
            ) : null,
          },
          {
            label: "Without adjudicator",
            value: missingAdjs,
            warn: missingAdjs > 0,
            extra: missingAdjs ? (
              <Link href={`/admin/rounds/${roundId}/adjudicators`}>Allocate</Link>
            ) : null,
          },
        ]}
      />
      <Button href="/public/draw" target="_blank">
        Open public draw
      </Button>

      <DisplayActions roundId={roundId} drawStatus={round.drawStatus} blockers={blockers} />
    </div>
  );
}
