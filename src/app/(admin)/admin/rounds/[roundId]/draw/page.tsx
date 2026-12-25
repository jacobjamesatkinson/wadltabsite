import { StaticTable } from "@/components/static-table";
import { StatStrip } from "@/components/stat-strip";
import { StatusTag } from "@/components/status-tag";
import { Alert } from "@/components/antd";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { PageHeader } from "@/components/page-header";
import { DivisionChip } from "@/components/division-chip";
import { generateDraw } from "@/lib/draw";
import { loadDrawInput } from "@/lib/draw/load";
import { loadDrawView, type DrawView } from "@/lib/draw/view";
import { loadLogoUrls } from "@/lib/institution-logos";
import { formatTimeslotTime } from "@/lib/timeslots/format";
import { RoundStepNav } from "../round-step-nav";
import { CreateDrawForm } from "./create-draw-form";
import { DrawActions } from "./draw-actions";
import { DrawReportView, DrawStatsStrip } from "./draw-report";
import { MatchupsEditor } from "./matchups-editor";

export default async function RoundDrawPage({ params }: { params: Promise<{ roundId: string }> }) {
  const { roundId } = await params;
  const round = await db.query.rounds.findFirst({
    where: (t, { eq: e }) => e(t.id, roundId),
  });
  if (!round) notFound();

  if (round.drawStatus === "none") {
    return <CreateDrawView roundId={roundId} roundName={round.name} />;
  }

  const [view, logos] = await Promise.all([loadDrawView(roundId), loadLogoUrls()]);
  return <ExistingDrawView view={view} logos={Object.fromEntries(logos)} />;
}

// ---------------------------------------------------------------------------

async function CreateDrawView({ roundId, roundName }: { roundId: string; roundName: string }) {
  const input = await loadDrawInput(roundId);
  // Dry run with the configured options to surface every problem before creating.
  const preview = generateDraw({ ...input, seed: "preflight" });
  const fatal = preview.report.issues.filter((i) => i.severity === "fatal");
  const onlyRoomIssues =
    fatal.length > 0 &&
    fatal.every((i) => i.code === "room_shortfall" || i.code === "no_rooms_for_venue");

  const venueName = new Map(input.venues.map((v) => [v.id, v.name]));
  const slotLabel = new Map(input.timeslots.map((t) => [t.id, formatTimeslotTime(t.startsAt)]));
  const divisionById = new Map(input.divisions.map((d) => [d.id, d]));

  // Group summary: venue × timeslot × division
  const groupSummary = new Map<
    string,
    {
      venue: string;
      timeslot: string;
      division: string;
      divisionSort: number;
      divisionChipColor: string | null;
      teams: number;
      venueId: string;
      timeslotId: string;
    }
  >();
  for (const t of input.teams) {
    if (!t.venueId || !t.timeslotId || !t.divisionId) continue;
    const key = `${t.venueId}|${t.timeslotId}|${t.divisionId}`;
    const div = divisionById.get(t.divisionId);
    const g = groupSummary.get(key) ?? {
      venue: venueName.get(t.venueId) ?? "?",
      timeslot: slotLabel.get(t.timeslotId) ?? "?",
      division: div?.name ?? "?",
      divisionSort: div?.sortOrder ?? 999,
      divisionChipColor: div?.chipColor ?? null,
      teams: 0,
      venueId: t.venueId,
      timeslotId: t.timeslotId,
    };
    g.teams++;
    groupSummary.set(key, g);
  }
  const roomsByVenue = new Map<string, number>();
  for (const r of input.rooms) roomsByVenue.set(r.venueId, (roomsByVenue.get(r.venueId) ?? 0) + 1);
  const debatesByVenueSlot = new Map<string, number>();
  for (const g of groupSummary.values()) {
    const key = `${g.venueId}|${g.timeslotId}`;
    debatesByVenueSlot.set(key, (debatesByVenueSlot.get(key) ?? 0) + Math.floor(g.teams / 2));
  }

  const incompleteTeams = input.teams.filter((t) => !t.venueId || !t.timeslotId || !t.divisionId);

  return (
    <div className="space-y-6">
      <RoundStepNav roundId={roundId} roundName={roundName} current="draw" />
      <PageHeader
        title="Create draw"
        description="Check the inputs below, choose how the draw should be generated, then create it. Teams are only ever paired with teams at the same venue, timeslot and division."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="space-y-4">
          <h2 className="text-base font-semibold">Inputs</h2>
          <StatStrip
            items={[
              { label: "Teams in draw", value: input.teams.length },
              { label: "Unavailable", value: input.unavailableTeamIds.length },
              { label: "Groups", value: groupSummary.size },
              { label: "Rooms available", value: input.rooms.length },
            ]}
          />

          {groupSummary.size > 0 ? (
            <StaticTable
              ariaLabel="Teams by venue, time and division"
              columns={[
                { title: "Venue" },
                { title: "Time" },
                { title: "Division" },
                { title: "Teams", align: "end" },
                { title: "Rooms needed / have", align: "end" },
              ]}
              rows={[...groupSummary.values()]
                .sort(
                  (a, b) =>
                    a.venue.localeCompare(b.venue) ||
                    a.timeslot.localeCompare(b.timeslot) ||
                    a.divisionSort - b.divisionSort ||
                    a.division.localeCompare(b.division)
                )
                .map((g) => {
                  const needed = debatesByVenueSlot.get(`${g.venueId}|${g.timeslotId}`) ?? 0;
                  const have = roomsByVenue.get(g.venueId) ?? 0;
                  return {
                    key: `${g.venueId}|${g.timeslotId}|${g.division}`,
                    cells: [
                      g.venue,
                      g.timeslot,
                      <DivisionChip key="division" name={g.division} color={g.divisionChipColor} />,
                      <span key="teams" className="tabular-nums">
                        {g.teams}
                        {g.teams % 2 === 1 ? (
                          <span className="ml-1 text-xs text-muted-foreground">(bye)</span>
                        ) : null}
                      </span>,
                      <span
                        key="rooms"
                        className={
                          have < needed
                            ? "font-medium text-destructive tabular-nums"
                            : "tabular-nums"
                        }
                      >
                        {needed} / {have}
                      </span>,
                    ],
                  };
                })}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              No teams have a venue, timeslot and division yet.{" "}
              <Link href="/admin/teams" className="underline underline-offset-2">
                Assign them on the Teams page.
              </Link>
            </p>
          )}

          {incompleteTeams.length > 0 ? (
            <p className="text-sm text-muted-foreground">
              {incompleteTeams.length} team{incompleteTeams.length === 1 ? " is" : "s are"} missing
              a venue, timeslot or division and listed under “must fix”.
            </p>
          ) : null}

          <h2 className="pt-2 text-base font-semibold">Preflight</h2>
          <DrawReportView report={preview.report} compact />
        </section>

        <section className="space-y-4">
          <h2 className="text-base font-semibold">Options</h2>
          <CreateDrawForm
            roundId={roundId}
            roundNumber={input.roundNumber}
            defaults={input.config.draw}
            blocked={fatal.length > 0}
            onlyRoomIssues={onlyRoomIssues}
          />
        </section>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function ExistingDrawView({ view, logos }: { view: DrawView; logos: Record<string, string> }) {
  const { round } = view;
  const status = round.drawStatus as "draft" | "published";
  const incomplete = view.debates.filter((d) => !d.affirmative || !d.negative).length;
  const noRoom = view.debates.filter((d) => !d.roomId).length;
  const unfilledAdj = view.debates.filter((d) => d.adjudicators.length === 0).length;

  return (
    <div className="space-y-6">
      <RoundStepNav roundId={round.id} roundName={round.name} current="draw" />
      <PageHeader
        title="Draw"
        description="Drag teams between debates, byes and the unallocated list. Teams can only be placed at their own venue, timeslot and division."
        actions={
          <DrawActions roundId={round.id} drawStatus={status} incompleteRooms={incomplete} />
        }
      />
      {status === "published" ? (
        <Alert
          type="warning"
          showIcon
          title="This draw is released. Teams see changes made here immediately."
        />
      ) : null}

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <StatusTag status={status} label={status === "published" ? "Released" : undefined} />
        {view.version ? (
          <span className="text-muted-foreground">
            {view.version.drawType.replace("_", "-")} draw
            {view.version.seed ? `, seed ${view.version.seed}` : ""}
          </span>
        ) : null}
        {incomplete > 0 ? (
          <span className="text-destructive">
            {incomplete} debate{incomplete === 1 ? "" : "s"} missing a team
          </span>
        ) : null}
        {noRoom > 0 ? (
          <span className="text-warning">
            {noRoom} debate{noRoom === 1 ? "" : "s"} without a room
          </span>
        ) : null}
        {unfilledAdj > 0 ? (
          <Link
            href={`/admin/rounds/${round.id}/adjudicators`}
            className="text-warning underline underline-offset-2"
          >
            {unfilledAdj} debate{unfilledAdj === 1 ? "" : "s"} without an adjudicator
          </Link>
        ) : null}
        {view.unallocated.length > 0 ? (
          <span className="text-warning">
            {view.unallocated.length} unallocated team{view.unallocated.length === 1 ? "" : "s"}
          </span>
        ) : null}
      </div>

      {view.version?.report ? (
        <>
          <DrawStatsStrip report={view.version.report} />
          <details>
            <summary className="cursor-pointer text-sm font-semibold">Generation report</summary>
            <div className="pt-3">
              <DrawReportView report={view.version.report} compact />
            </div>
          </details>
        </>
      ) : null}

      <MatchupsEditor view={view} logos={logos} />
    </div>
  );
}
