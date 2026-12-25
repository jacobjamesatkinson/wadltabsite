import Link from "next/link";
import { notFound } from "next/navigation";
import { eq, inArray } from "drizzle-orm";
import { AvailabilityCalendar } from "@/components/availability-calendar";
import { PageCrumb } from "@/components/layout/breadcrumbs";
import { PersonAvatar } from "@/components/person-avatar";
import { dash, DetailCard, EmailLink, Field, none, Row } from "@/components/record";
import { StaticTable } from "@/components/static-table";
import { StatusTag } from "@/components/status-tag";
import { db } from "@/db";
import {
  adjudicatorAssignments,
  adjudicatorConflicts,
  ballots,
  competitionTimeslots,
  debates,
  institutions,
  rooms,
  rounds,
  speakerScores,
  teams,
  venues,
} from "@/db/schema";
import { loadNights } from "@/lib/adjudicators/nights";
import { loadPhotoUrls } from "@/lib/adjudicators/photos";
import { isJudge, ROLE_LABELS, toRole } from "@/lib/adjudicators/roles";
import { fromHundredths } from "@/lib/ballots/validate";
import { formatDisplayDate, formatLocalDate, venueDebateDate } from "@/lib/roster/dates";
import { formatTeamDisplayName } from "@/lib/teams/display-name";
import { formatTimeslotTime } from "@/lib/timeslots/format";
import { AdjudicatorEditForm } from "../adjudicator-form";

export default async function AdjudicatorRecordPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await db.query.adjudicatorProfiles.findFirst({
    where: (t, { eq: e }) => e(t.id, id),
  });
  if (!profile) notFound();

  const [person, placements, venueRows, roomRows, slotRows, conflicts, photos, calendar] =
    await Promise.all([
      db.query.user.findFirst({ where: (t, { eq: e }) => e(t.id, profile.userId) }),
      db
        .select({ role: adjudicatorAssignments.role, debate: debates, round: rounds })
        .from(adjudicatorAssignments)
        .innerJoin(debates, eq(debates.id, adjudicatorAssignments.debateId))
        .innerJoin(rounds, eq(rounds.id, debates.roundId))
        .where(eq(adjudicatorAssignments.adjudicatorId, id)),
      db.select().from(venues),
      db.select().from(rooms),
      db.select().from(competitionTimeslots),
      db
        .select({
          id: adjudicatorConflicts.id,
          reason: adjudicatorConflicts.reason,
          team: teams,
          institution: institutions,
        })
        .from(adjudicatorConflicts)
        .leftJoin(teams, eq(teams.id, adjudicatorConflicts.teamId))
        .leftJoin(institutions, eq(institutions.id, adjudicatorConflicts.institutionId))
        .where(eq(adjudicatorConflicts.adjudicatorId, id)),
      loadPhotoUrls(),
      loadNights(id, { showDrafts: true }),
    ]);

  const debateIds = placements.map((p) => p.debate.id);
  const ballotRows = debateIds.length
    ? await db.select().from(ballots).where(inArray(ballots.debateId, debateIds))
    : [];
  const live = ballotRows.filter((b) => !b.discarded);
  const chaired = new Set(placements.filter((p) => p.role === "chair").map((p) => p.debate.id));
  const chairedBallots = live.filter((b) => b.status === "accepted" && chaired.has(b.debateId));
  const scores = chairedBallots.length
    ? await db
        .select()
        .from(speakerScores)
        .where(inArray(speakerScores.ballotId, chairedBallots.map((b) => b.id)))
    : [];
  const averageScore = scores.length
    ? scores.reduce((sum, s) => sum + fromHundredths(s.scoreHundredths), 0) / scores.length
    : null;

  const venueMap = new Map(venueRows.map((v) => [v.id, v]));
  const roomMap = new Map(roomRows.map((r) => [r.id, r.identifier]));
  const slotMap = new Map(slotRows.map((s) => [s.id, s]));
  const rows = placements
    .map(({ role, debate, round }) => {
      const venue = debate.venueId ? venueMap.get(debate.venueId) : undefined;
      const slot = debate.timeslotId ? slotMap.get(debate.timeslotId) : undefined;
      return { role, debate, round, venue, slot, date: venueDebateDate(round.date, venue?.rosterDay) };
    })
    .sort(
      (a, b) =>
        b.round.number - a.round.number ||
        (a.date?.getTime() ?? 0) - (b.date?.getTime() ?? 0) ||
        (a.slot?.sortOrder ?? 0) - (b.slot?.sortOrder ?? 0)
    );
  const ballotState = (debateId: string) => {
    const mine = live.filter((b) => b.debateId === debateId);
    if (mine.some((b) => b.status === "accepted")) return "Confirmed";
    return mine.length > 0 ? "Unconfirmed" : null;
  };
  const now = new Date();
  const owing = rows.filter(
    (r) => isJudge(r.role) && r.date && r.date < now && !ballotState(r.debate.id)
  ).length;
  const name = person?.name ?? "Unnamed adjudicator";
  const photoUrl = photos.get(id) ?? null;

  return (
    <>
      <PageCrumb label={name} />
      <div className="flex flex-col gap-3">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-lg bg-white p-4">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <PersonAvatar name={name} photoUrl={photoUrl} size={48} />
            <div className="flex min-w-0 flex-col items-start gap-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl leading-7 font-bold">{name}</h1>
                <StatusTag status={profile.active ? "active" : "inactive"} />
              </div>
              {person ? <EmailLink email={person.email} /> : null}
            </div>
            <span aria-hidden className="hidden h-9 w-px bg-border sm:block" />
            <dl className="m-0 flex flex-wrap items-start gap-x-10 gap-y-2 sm:pl-3">
              <Field label="Adjudicator ID" strong>
                {profile.id}
              </Field>
              <Field label="Rating" title="Out of 100, set by admins" strong>
                {profile.rating ?? <span className="text-muted-foreground">Unrated</span>}
              </Field>
            </dl>
          </div>
          <AdjudicatorEditForm profile={{ ...profile, name, photoUrl }} />
        </header>

        <div className="grid gap-3 md:grid-cols-2">
          <DetailCard title="Record">
            <Row line>
              <Field label="Debates">{rows.length}</Field>
              <Field label="As chair">{chaired.size}</Field>
            </Row>
            <Row>
              <Field
                label="Average speaker score"
                title="Average score given to a speaker, in confirmed debates they chaired"
              >
                {averageScore?.toFixed(1) ?? dash}
              </Field>
              <Field label="Past debates without a ballot">{owing}</Field>
            </Row>
          </DetailCard>
          <DetailCard title="Details">
            <Row line>
              <Field label="Qualifications">{profile.qualifications || none}</Field>
            </Row>
            <Row>
              <Field label="Notes">{profile.notes || none}</Field>
            </Row>
          </DetailCard>
        </div>

        <section className="flex flex-col gap-2 rounded-lg bg-white p-4">
          <h2 className="text-base leading-[normal] font-semibold">Debates</h2>
          <StaticTable
            bare
            ariaLabel="Debates"
            emptyText="Not placed in any debates yet."
            columns={[
              { title: "Round" },
              { title: "Date" },
              { title: "Venue" },
              { title: "Room" },
              { title: "Role" },
              { title: "Debate" },
              { title: "Ballot" },
            ]}
            rows={rows.map(({ role, debate, round, venue, slot, date }) => {
              const ballot = ballotState(debate.id);
              return {
                key: debate.id,
                cells: [
                  round.name,
                  [date && formatDisplayDate(date), slot && formatTimeslotTime(slot.startsAt)]
                    .filter(Boolean)
                    .join(", ") || dash,
                  venue?.name ?? dash,
                  (debate.roomId && roomMap.get(debate.roomId)) || dash,
                  ROLE_LABELS[toRole(role)],
                  <Link key="debate" href={`/admin/debates/${debate.id}`}>
                    {debate.affirmativeTeamName ?? "No team"} v {debate.negativeTeamName ?? "No team"}
                  </Link>,
                  ballot ? <StatusTag key="ballot" status={ballot} /> : dash,
                ],
              };
            })}
          />
        </section>

        {conflicts.length > 0 ? (
          <section className="flex flex-col gap-2 rounded-lg bg-white p-4">
            <h2 className="text-base leading-[normal] font-semibold">Conflicts</h2>
            <StaticTable
              bare
              ariaLabel="Conflicts"
              columns={[{ title: "Should not judge" }, { title: "Reason" }]}
              rows={conflicts.map((c) => ({
                key: c.id,
                cells: [
                  c.team ? (
                    <Link key="team" href={`/admin/teams/${c.team.id}`}>
                      {formatTeamDisplayName(c.team, c.institution)}
                    </Link>
                  ) : c.institution ? (
                    <Link key="school" href={`/admin/institutions/${c.institution.id}`}>
                      {c.institution.name}
                    </Link>
                  ) : (
                    dash
                  ),
                  c.reason || dash,
                ],
              }))}
            />
          </section>
        ) : null}

        <h2 className="m-0 mt-2 text-base font-semibold">Availability</h2>
        <AvailabilityCalendar
          adjudicatorId={id}
          nights={calendar.nights}
          undatedRounds={calendar.undatedRounds}
          today={formatLocalDate(now)}
          own={false}
        />
      </div>
    </>
  );
}
