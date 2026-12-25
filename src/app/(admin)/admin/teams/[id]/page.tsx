import { notFound } from "next/navigation";
import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { appBaseUrl } from "@/lib/app-url";
import { openToken } from "@/lib/tokens";
import {
  adjudicatorAssignments,
  adjudicatorConflicts,
  adjudicatorProfiles,
  ballots,
  competitionTimeslots,
  debates,
  institutionMemberships,
  normalizeCompetitionConfig,
  postponementRequests,
  rooms,
  rounds,
  speakerDeletionRequests,
  speakers,
  teamAccessTokens,
  teams,
  user,
  userRoles,
} from "@/db/schema";
import { ensureSiteCompetition } from "@/lib/competition";
import { loadLogoUrls } from "@/lib/institution-logos";
import { venueDebateDate } from "@/lib/roster/dates";
import { PageCrumb } from "@/components/layout/breadcrumbs";
import { compareTeamNames, formatTeamDisplayName } from "@/lib/teams/display-name";
import { roleSuffix, sortPanel } from "@/lib/adjudicators/roles";
import { rankWithin, summariseScores } from "@/lib/teams/record";
import { formatTimeslotTime } from "@/lib/timeslots/format";
import { TeamForm } from "../team-form";
import { SpeakerDeletionRequests } from "./speaker-deletion-requests";
import { ConflictsPanel, PostponementsPanel } from "./team-panels";
import { TeamDebates, type TeamDebateRow } from "./team-debates-table";
import { TeamPrivateLink } from "./team-private-link";
import { TeamSummary } from "./team-summary";
import { TeamTabs } from "./team-tabs";
import { loadSpeakerRecords } from "@/lib/speakers/stats";
import { SpeakersManager } from "./speakers-manager";

/** "Tue, 7 Mar, 6:15 pm" */
function formatDebateDate(date: Date | null, time: string | null): string {
  const day = date?.toLocaleDateString("en-AU", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  return [day, time].filter(Boolean).join(", ") || "—";
}

export default async function TeamDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const team = await db.query.teams.findFirst({
    where: (t, { eq: e }) => e(t.id, id),
  });
  if (!team) notFound();

  const competition = await ensureSiteCompetition();
  const [
    institution,
    divisions,
    institutions,
    venues,
    competitionSlots,
    speakerRows,
    allDebates,
    roundRows,
    roomRows,
    ballotRows,
    activeToken,
    pendingDeletionRows,
    memberships,
    coordinatorRoles,
    userRows,
    conflictRows,
    divisionTeams,
    logos,
    speakerRecords,
  ] = await Promise.all([
    team.institutionId
      ? db.query.institutions.findFirst({
          where: (t, { eq: e }) => e(t.id, team.institutionId!),
        })
      : Promise.resolve(undefined),
    db.query.divisions.findMany({
      where: (t, { eq: e }) => e(t.competitionId, competition.id),
    }),
    db.query.institutions.findMany(),
    db.query.venues.findMany(),
    db
      .select()
      .from(competitionTimeslots)
      .where(eq(competitionTimeslots.competitionId, competition.id)),
    db.select().from(speakers).where(eq(speakers.teamId, id)),
    db.select().from(debates),
    db.select().from(rounds),
    db.select().from(rooms),
    db.select().from(ballots),
    db
      .select()
      .from(teamAccessTokens)
      .where(and(eq(teamAccessTokens.teamId, id), isNull(teamAccessTokens.revokedAt)))
      .limit(1)
      .then((rows) => rows[0] ?? null),
    db
      .select()
      .from(speakerDeletionRequests)
      .where(
        and(eq(speakerDeletionRequests.teamId, id), eq(speakerDeletionRequests.status, "pending"))
      ),
    team.institutionId
      ? db
          .select()
          .from(institutionMemberships)
          .where(eq(institutionMemberships.institutionId, team.institutionId))
      : Promise.resolve([]),
    team.institutionId
      ? db
          .select()
          .from(userRoles)
          .where(
            and(
              eq(userRoles.institutionId, team.institutionId),
              eq(userRoles.role, "coordinator")
            )
          )
      : Promise.resolve([]),
    db.select({ id: user.id, name: user.name, email: user.email, status: user.status }).from(user),
    db
      .select({
        id: adjudicatorConflicts.id,
        name: user.name,
        teamId: adjudicatorConflicts.teamId,
        reason: adjudicatorConflicts.reason,
      })
      .from(adjudicatorConflicts)
      .innerJoin(adjudicatorProfiles, eq(adjudicatorProfiles.id, adjudicatorConflicts.adjudicatorId))
      .innerJoin(user, eq(user.id, adjudicatorProfiles.userId))
      .where(
        team.institutionId
          ? or(
              eq(adjudicatorConflicts.teamId, id),
              eq(adjudicatorConflicts.institutionId, team.institutionId)
            )
          : eq(adjudicatorConflicts.teamId, id)
      ),
    team.divisionId
      ? db
          .select()
          .from(teams)
          .where(and(eq(teams.divisionId, team.divisionId), eq(teams.status, "active")))
      : Promise.resolve([]),
    loadLogoUrls(),
    loadSpeakerRecords(),
  ]);

  const debateRows = allDebates.filter(
    (d) => d.affirmativeTeamId === id || d.negativeTeamId === id
  );
  const debateIds = debateRows.map((d) => d.id);
  const [assignmentRows, postponementRows] = debateIds.length
    ? await Promise.all([
        db
          .select({
            id: adjudicatorAssignments.adjudicatorId,
            debateId: adjudicatorAssignments.debateId,
            role: adjudicatorAssignments.role,
            name: user.name,
          })
          .from(adjudicatorAssignments)
          .innerJoin(
            adjudicatorProfiles,
            eq(adjudicatorProfiles.id, adjudicatorAssignments.adjudicatorId)
          )
          .innerJoin(user, eq(user.id, adjudicatorProfiles.userId))
          .where(inArray(adjudicatorAssignments.debateId, debateIds)),
        db
          .select()
          .from(postponementRequests)
          .where(inArray(postponementRequests.debateId, debateIds)),
      ])
    : [[], []];

  const roundMap = new Map(roundRows.map((r) => [r.id, r]));
  const roomMap = new Map(roomRows.map((r) => [r.id, r.identifier]));
  const slotMap = new Map(competitionSlots.map((s) => [s.id, formatTimeslotTime(s.startsAt)]));

  const venueMap = new Map(venues.map((v) => [v.id, v]));
  const institutionMap = new Map(institutions.map((i) => [i.id, i]));
  const nameOf = (t: typeof team) =>
    formatTeamDisplayName(t, t.institutionId ? institutionMap.get(t.institutionId) : null);

  const orderedDebates = [...debateRows].sort(
    (a, b) =>
      (roundMap.get(a.roundId)?.number ?? 0) - (roundMap.get(b.roundId)?.number ?? 0)
  );
  const debateTableRows = orderedDebates.map((d): TeamDebateRow => {
    const round = roundMap.get(d.roundId);
    const isAff = d.affirmativeTeamId === id;
    const opponentId = isAff ? d.negativeTeamId : d.affirmativeTeamId;
    const opponentName = isAff ? d.negativeTeamName : d.affirmativeTeamName;

    const live = ballotRows.filter((b) => b.debateId === d.id && !b.discarded);
    const confirmed = live.find((b) => b.status === "accepted");
    let result = "Pending";
    if (confirmed?.winnerTeamId) result = confirmed.winnerTeamId === id ? "Win" : "Loss";
    else if (confirmed) result = "Draw";
    else if (d.status === "cancelled") result = "Cancelled";
    else if (d.status === "postponed") result = "Postponed";

    const panel = assignmentRows.filter((a) => a.debateId === d.id);
    const slot = d.timeslotId ? (slotMap.get(d.timeslotId) ?? null) : null;
    return {
      id: d.id,
      round: round?.name ?? "—",
      date: formatDebateDate(
        venueDebateDate(round?.date, d.venueId ? venueMap.get(d.venueId)?.rosterDay : null),
        slot
      ),
      room: d.roomId ? (roomMap.get(d.roomId) ?? null) : null,
      side: isAff ? "Aff" : "Neg",
      opponent: opponentId ? { id: opponentId, name: opponentName ?? "Unnamed team" } : null,
      result,
      ballot: opponentId
        ? {
            href: `/admin/rounds/${d.roundId}/results/${d.id}/ballot`,
            label: live.length > 0 ? "View ballot" : "Add ballot",
          }
        : null,
      adjudicators: sortPanel(panel).map((a) => ({
        id: a.id,
        name: a.name,
        suffix: roleSuffix(a.role, panel),
      })),
    };
  });

  const activeTokenValue = openToken(activeToken?.accessToken ?? null);
  const privateUrl = activeTokenValue !== null ? `${appBaseUrl()}/team/${activeTokenValue}` : null;

  const displayName = formatTeamDisplayName(team, institution);
  const division = team.divisionId ? divisions.find((d) => d.id === team.divisionId) : undefined;
  const venue = team.venueId ? venues.find((v) => v.id === team.venueId) : undefined;
  const timeslot = team.timeslotId
    ? competitionSlots.find((s) => s.id === team.timeslotId)
    : undefined;

  const coordinatorIds = new Set<string>();
  for (const m of memberships) coordinatorIds.add(m.userId);
  for (const r of coordinatorRoles) coordinatorIds.add(r.userId);
  const userMap = new Map(userRows.map((u) => [u.id, u]));
  const coordinators = [...coordinatorIds]
    .map((userId) => userMap.get(userId))
    .filter((u): u is NonNullable<typeof u> => Boolean(u) && u!.status === "active")
    .map((u) => ({ name: u.name, email: u.email }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const scores = summariseScores(id, allDebates, ballotRows);
  const config = normalizeCompetitionConfig(competition.config);
  const venueTeams = divisionTeams.filter((t) => t.venueId === team.venueId);
  const sameSchool = team.institutionId
    ? divisionTeams
        .filter((t) => t.id !== id && t.institutionId === team.institutionId)
        .map((t) => ({ id: t.id, name: nameOf(t) }))
        .sort((a, b) => compareTeamNames(a.name, b.name))
    : [];

  return (
    <>
      <PageCrumb label={displayName} />

      <TeamSummary
        data={{
          displayName,
          id: team.id,
          status: team.status,
          institution: institution
            ? {
                id: institution.id,
                name: institution.name,
                shortName: institution.shortName,
                logoUrl: logos.get(institution.id) ?? null,
              }
            : null,
          venue: venue?.name ?? null,
          division: division?.name ?? "—",
          divisionChipColor: division?.chipColor ?? null,
          timeslot: timeslot ? formatTimeslotTime(timeslot.startsAt) : null,
          coordinators,
          record: {
            winLoss: `${team.wins}–${team.losses}`,
            average: scores.average?.toFixed(1) ?? null,
            deviation: scores.deviation?.toFixed(1) ?? null,
            drawStrength: scores.drawStrength?.toString() ?? null,
            divisionRank: rankWithin(id, divisionTeams, nameOf, config),
            venueRank: team.venueId ? rankWithin(id, venueTeams, nameOf, config) : null,
            adjudicatorConflicts: conflictRows.length,
            teamConflicts: sameSchool.length,
          },
        }}
        actions={
          <TeamForm
              competitionId={competition.id}
              institutions={institutions.map((i) => ({
                id: i.id,
                name: i.name,
                shortName: i.shortName,
              }))}
              divisions={[...divisions]
                .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
                .map((d) => ({
                  id: d.id,
                  name: d.name,
                }))}
              venues={venues.map((v) => ({ id: v.id, name: v.name }))}
              timeslots={[...competitionSlots]
                .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
                .map((t) => ({
                  id: t.id,
                  startsAt: t.startsAt,
                }))}
              team={team}
          />
        }
      />

      <TeamDebates debates={debateTableRows} />

      <TeamTabs
        speakersCount={speakerRows.length}
        speakers={
          <div className="space-y-3">
            <SpeakerDeletionRequests
              requests={pendingDeletionRows.map((r) => ({
                id: r.id,
                speakerName:
                  speakerRows.find((s) => s.id === r.speakerId)?.name ?? "Unknown speaker",
              }))}
            />
            <SpeakersManager
              teamId={team.id}
              speakers={speakerRows
                .map((speaker) => {
                  const record = speakerRecords.find((row) => row.id === speaker.id);
                  return {
                    id: speaker.id,
                    name: speaker.name,
                    speeches: record?.speeches ?? 0,
                    average: record?.average ?? null,
                    deviation: record?.deviation ?? null,
                    divisionRank: record?.divisionRank ?? null,
                    divisionRankOf: record?.divisionRankOf ?? null,
                    rounds: record?.rounds ?? [],
                  };
                })
                .sort((a, b) => a.name.localeCompare(b.name))}
            />
          </div>
        }
        privateUrl={
          <TeamPrivateLink
            teamId={team.id}
            initialUrl={privateUrl}
            hasActiveLink={activeToken != null}
          />
        }
        conflicts={
          <ConflictsPanel
            adjudicators={conflictRows.map((c) => ({
              id: c.id,
              name: c.name,
              appliesTo: c.teamId ? "This team" : (institution?.name ?? "School"),
              reason: c.reason,
            }))}
            teams={sameSchool}
          />
        }
        postponements={
          <PostponementsPanel
            requests={postponementRows.map((p) => {
              const debate = orderedDebates.find((d) => d.id === p.debateId);
              return {
                id: p.id,
                round: (debate && roundMap.get(debate.roundId)?.name) ?? "—",
                opponent:
                  (debate?.affirmativeTeamId === id
                    ? debate.negativeTeamName
                    : debate?.affirmativeTeamName) ?? "—",
                reason: p.reason,
                requestedBy: userMap.get(p.requestedBy)?.name ?? "—",
                status: p.status,
              };
            })}
          />
        }
      />
    </>
  );
}
