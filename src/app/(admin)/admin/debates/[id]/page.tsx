import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq, inArray } from "drizzle-orm";
import { BallotHistory } from "@/components/ballots/ballot-history";
import { DivisionChip } from "@/components/division-chip";
import { PageCrumb } from "@/components/layout/breadcrumbs";
import { LinkButton } from "@/components/link-button";
import { PersonAvatar } from "@/components/person-avatar";
import { dash, DetailCard, Field, Row } from "@/components/record";
import { StaticTable } from "@/components/static-table";
import { StatusTag } from "@/components/status-tag";
import { db } from "@/db";
import {
  adjudicatorAssignments,
  adjudicatorProfiles,
  ballots,
  debates,
  postponementRequests,
  speakers,
  teams,
  user,
} from "@/db/schema";
import { loadPhotoUrls } from "@/lib/adjudicators/photos";
import { ROLE_LABELS, sortPanel, toRole } from "@/lib/adjudicators/roles";
import { loadBallotDebate, type BallotTeam } from "@/lib/ballots/load";
import { loadLogoUrls } from "@/lib/institution-logos";
import { formatDisplayDate, venueDebateDate } from "@/lib/roster/dates";
import { teamAverages } from "@/lib/teams/record";

export default async function DebateRecordPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [debate, record] = await Promise.all([
    db.query.debates.findFirst({ where: (t, { eq: e }) => e(t.id, id) }),
    loadBallotDebate(id),
  ]);
  if (!debate || !record) notFound();

  const teamIds = [debate.affirmativeTeamId, debate.negativeTeamId].flatMap((x) => x ?? []);
  const [round, venue, division, panel, teamRows, speakerRows, scoredDebates, confirmed, photos, logos, requests] =
    await Promise.all([
      db.query.rounds.findFirst({ where: (t, { eq: e }) => e(t.id, debate.roundId) }),
      debate.venueId
        ? db.query.venues.findFirst({ where: (t, { eq: e }) => e(t.id, debate.venueId!) })
        : undefined,
      debate.divisionId
        ? db.query.divisions.findFirst({ where: (t, { eq: e }) => e(t.id, debate.divisionId!) })
        : undefined,
      db
        .select({
          id: adjudicatorProfiles.id,
          name: user.name,
          role: adjudicatorAssignments.role,
          rating: adjudicatorProfiles.rating,
        })
        .from(adjudicatorAssignments)
        .innerJoin(
          adjudicatorProfiles,
          eq(adjudicatorProfiles.id, adjudicatorAssignments.adjudicatorId)
        )
        .innerJoin(user, eq(user.id, adjudicatorProfiles.userId))
        .where(eq(adjudicatorAssignments.debateId, id)),
      teamIds.length ? db.select().from(teams).where(inArray(teams.id, teamIds)) : [],
      // Includes speakers who have since left the team, so old scores keep their names.
      teamIds.length ? db.select().from(speakers).where(inArray(speakers.teamId, teamIds)) : [],
      db
        .select({
          id: debates.id,
          affirmativeTeamId: debates.affirmativeTeamId,
          negativeTeamId: debates.negativeTeamId,
        })
        .from(debates),
      db.select().from(ballots).where(eq(ballots.status, "accepted")),
      loadPhotoUrls(),
      loadLogoUrls(),
      db
        .select({
          id: postponementRequests.id,
          reason: postponementRequests.reason,
          status: postponementRequests.status,
          by: user.name,
        })
        .from(postponementRequests)
        .innerJoin(user, eq(user.id, postponementRequests.requestedBy))
        .where(eq(postponementRequests.debateId, id)),
    ]);

  const averages = teamAverages(scoredDebates, confirmed);
  const speakerName = new Map(speakerRows.map((s) => [s.id, s.name]));
  const date = venueDebateDate(round?.date, venue?.rosterDay);
  const ballot = record.current;
  const title = `${record.affirmative?.name ?? "No team"} v ${record.negative?.name ?? "No team"}`;
  const state =
    debate.status === "postponed" || debate.status === "cancelled"
      ? debate.status
      : ballot
        ? ballot.status === "accepted"
          ? "confirmed"
          : "unconfirmed"
        : "none";
  const ballotHref = `/admin/rounds/${debate.roundId}/results/${id}/ballot`;

  const side = (
    label: string,
    team: BallotTeam | null,
    total: number | null | undefined,
    speeches: NonNullable<typeof ballot>["speeches"]["affirmative"] | undefined
  ) => {
    const row = teamRows.find((t) => t.id === team?.id);
    const logo = row?.institutionId ? logos.get(row.institutionId) : undefined;
    const average = team ? averages.get(team.id) : undefined;
    return (
      <DetailCard title={label}>
        {team ? (
          <>
            <div className="flex items-center gap-3 border-b py-2.5">
              {logo ? (
                <Image
                  src={logo}
                  alt=""
                  width={36}
                  height={36}
                  unoptimized
                  className="size-9 shrink-0 object-contain"
                />
              ) : null}
              <div className="min-w-0 flex-1">
                <Link href={`/admin/teams/${team.id}`} className="font-semibold">
                  {team.name}
                </Link>
                {ballot?.winnerTeamId === team.id ? (
                  <p className="m-0 text-xs font-medium text-success">Winner</p>
                ) : null}
              </div>
              {total != null ? (
                <span className="text-2xl font-semibold tabular-nums">{total}</span>
              ) : null}
            </div>
            <Row line>
              <Field label="W-L" title="Wins and losses this season">
                {row ? `${row.wins}–${row.losses}` : dash}
              </Field>
              <Field label="Average" title="Average total speaker score this season">
                {average?.toFixed(1) ?? dash}
              </Field>
            </Row>
            <ul className="m-0 list-none p-0 pt-1.5 text-sm">
              {speeches
                ? speeches.map((s) => (
                    <li key={s.position} className="flex gap-3 py-1">
                      <span className="w-4 text-muted-foreground tabular-nums">{s.position}</span>
                      <span className="min-w-0 flex-1 truncate">
                        {(s.speakerId && speakerName.get(s.speakerId)) || "Not named"}
                        {s.ghost ? " (ghost)" : ""}
                      </span>
                      <span className="font-medium tabular-nums">{s.score}</span>
                    </li>
                  ))
                : team.speakers.map((s) => (
                    <li key={s.id} className="py-1">
                      {s.name}
                    </li>
                  ))}
              {!speeches && team.speakers.length === 0 ? (
                <li className="py-1 text-muted-foreground">No speakers listed</li>
              ) : null}
            </ul>
          </>
        ) : (
          <p className="m-0 py-2.5 text-sm text-destructive">
            No team.{" "}
            <Link href={`/admin/rounds/${debate.roundId}/draw`}>Add one in the draw</Link>
          </p>
        )}
      </DetailCard>
    );
  };

  return (
    <>
      <PageCrumb label={title} />
      <div className="flex flex-col gap-3">
        <header className="flex flex-col gap-3 rounded-lg bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl leading-7 font-bold">{title}</h1>
                {division ? <DivisionChip name={division.name} color={division.chipColor} /> : null}
                <StatusTag status={state} label={state === "none" ? "No ballot" : undefined} />
              </div>
              <Link
                href={`/admin/rounds/${debate.roundId}/draw`}
                className="plain-link text-[13px] text-muted-foreground!"
              >
                {record.roundName}
              </Link>
            </div>
            {record.affirmative && record.negative ? (
              <LinkButton type="primary" href={ballotHref}>
                {ballot ? "Edit ballot" : "Enter ballot"}
              </LinkButton>
            ) : null}
          </div>
          <dl className="m-0 flex flex-wrap items-start gap-x-10 gap-y-2">
            <Field label="Debate ID" strong>
              {debate.id}
            </Field>
            <Field label="Date" strong>
              {date ? formatDisplayDate(date) : dash}
            </Field>
            <Field label="Time" strong>
              {record.timeslot}
            </Field>
            <Field label="Venue" strong>
              {record.venue}
            </Field>
            <Field label="Room" strong>
              {record.room}
            </Field>
          </dl>
          {debate.notes?.trim() ? (
            <p className="m-0 text-sm">
              <span className="text-muted-foreground">Comments: </span>
              {debate.notes}
            </p>
          ) : null}
        </header>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {side("Affirmative", record.affirmative, ballot?.affTotal, ballot?.speeches.affirmative)}
          {side("Negative", record.negative, ballot?.negTotal, ballot?.speeches.negative)}
          <DetailCard title="Adjudicators">
            {panel.length === 0 ? (
              <p className="m-0 py-2.5 text-sm text-muted-foreground">Nobody yet</p>
            ) : (
              <ul className="m-0 list-none space-y-2 p-0 py-2.5">
                {sortPanel(panel).map((a) => (
                  <li key={a.id} className="flex items-center gap-2.5">
                    <PersonAvatar name={a.name} photoUrl={photos.get(a.id)} size={32} />
                    <span className="min-w-0 flex-1">
                      <Link href={`/admin/adjudicators/${a.id}`} className="block truncate">
                        {a.name}
                      </Link>
                      <span className="block text-xs text-muted-foreground">
                        {ROLE_LABELS[toRole(a.role)]},{" "}
                        {a.rating === null ? "unrated" : `rated ${a.rating}`}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {debate.venueId ? (
              <LinkButton
                className="self-start"
                href={`/admin/rounds/${debate.roundId}/adjudicators?debate=${id}`}
              >
                Change adjudicators
              </LinkButton>
            ) : null}
          </DetailCard>
        </div>

        <BallotHistory debate={record} />

        {requests.length > 0 ? (
          <section className="flex flex-col gap-2 rounded-lg bg-white p-4">
            <h2 className="text-base leading-[normal] font-semibold">Postponement requests</h2>
            <StaticTable
              bare
              ariaLabel="Postponement requests"
              columns={[{ title: "Requested by" }, { title: "Reason" }, { title: "Status" }]}
              rows={requests.map((r) => ({
                key: r.id,
                cells: [r.by, r.reason, <StatusTag key="status" status={r.status} />],
              }))}
            />
          </section>
        ) : null}
      </div>
    </>
  );
}
