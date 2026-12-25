import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  adjudicatorAssignments,
  adjudicatorAvailability,
  adjudicatorConflicts,
  adjudicatorProfiles,
  ballots,
  competitionTimeslots,
  debates,
  divisions,
  normalizeCompetitionConfig,
  rooms,
  rounds,
  teams,
  user,
  venues,
} from "@/db/schema";
import { UserError } from "@/lib/action";
import { formatLocalDate, venueDebateDate } from "@/lib/roster/dates";
import { loadLogoUrls } from "@/lib/institution-logos";
import { teamAverages } from "@/lib/teams/record";
import { loadPhotoUrls } from "./photos";
import { sortPanel, toRole, type AdjRole } from "./roles";
import { availabilityKey } from "./rules";

export type AllocationTimeslot = { id: string; startsAt: string; sortOrder: number };

export type AllocationSeat = {
  adjudicatorId: string;
  name: string;
  role: AdjRole;
  /** An admin placed them despite a problem. */
  overridden: boolean;
};

/** Where someone is judging. */
export type Placement = {
  debateId: string;
  venueId: string;
  venueName: string;
  dayKey: string;
  timeslotId: string;
  roomLabel: string;
};

export type AllocationCell = {
  debateId: string;
  venueId: string;
  venueName: string;
  /** The day this venue debates in this round. Venues sharing a key share a day. */
  dayKey: string;
  roomId: string | null;
  roomLabel: string;
  timeslotId: string | null;
  affirmative: string | null;
  negative: string | null;
  affirmativeTeamId: string | null;
  negativeTeamId: string | null;
  affirmativeLogo: string | null;
  negativeLogo: string | null;
  institutionIds: string[];
  /** The two teams' average scores, averaged. Null when neither has a confirmed result. */
  strength: number | null;
  bracket: number;
  division: string | null;
  divisionChipColor: string | null;
  seats: AllocationSeat[];
};

export type AllocationVenue = {
  id: string;
  name: string;
  /** "Mon 26 Oct", or null when the round has no date. */
  day: string | null;
  dayKey: string;
  rooms: Array<{ id: string; identifier: string }>;
  cells: AllocationCell[];
};

export type AllocationAdjudicator = {
  id: string;
  name: string;
  rating: number | null;
  photoUrl: string | null;
  conflictInstitutionIds: string[];
  conflictTeamIds: string[];
  /** availabilityKey of each venue and timeslot they ruled out. */
  unavailable: string[];
  /** Venues they have given any availability for. */
  answeredVenueIds: string[];
  /** Debates in this round, at every venue. */
  placements: Placement[];
  otherRoundDebates: number;
};

export type AllocationData = {
  round: typeof rounds.$inferSelect;
  panelSize: number;
  timeslots: AllocationTimeslot[];
  /** In date order. */
  venues: AllocationVenue[];
  /** Active adjudicators only. */
  adjudicators: AllocationAdjudicator[];
};

export async function loadAllocationData(roundId: string): Promise<AllocationData> {
  const round = await db.query.rounds.findFirst({ where: (t, { eq: e }) => e(t.id, roundId) });
  if (!round) throw new UserError("NOT_FOUND");
  const competition = await db.query.competitions.findFirst({
    where: (t, { eq: e }) => e(t.id, round.competitionId),
  });
  if (!competition) throw new UserError("NOT_FOUND");
  const config = normalizeCompetitionConfig(competition.config);

  const debateRows = await db.select().from(debates).where(eq(debates.roundId, roundId));

  const [
    slotRows,
    venueRows,
    roomRows,
    teamRows,
    profiles,
    users,
    conflicts,
    availRows,
    allAssignments,
    divisionRows,
    allDebates,
    confirmedBallots,
    photos,
    logos,
  ] = await Promise.all([
    db
      .select()
      .from(competitionTimeslots)
      .where(eq(competitionTimeslots.competitionId, competition.id))
      .orderBy(asc(competitionTimeslots.sortOrder), asc(competitionTimeslots.startsAt)),
    db.select().from(venues).where(eq(venues.status, "active")),
    db.select().from(rooms),
    db.select().from(teams),
    db.select().from(adjudicatorProfiles),
    db.select({ id: user.id, name: user.name }).from(user),
    db.select().from(adjudicatorConflicts),
    db.select().from(adjudicatorAvailability).where(eq(adjudicatorAvailability.roundId, roundId)),
    db.select().from(adjudicatorAssignments),
    db.select().from(divisions).where(eq(divisions.competitionId, competition.id)),
    db
      .select({
        id: debates.id,
        affirmativeTeamId: debates.affirmativeTeamId,
        negativeTeamId: debates.negativeTeamId,
      })
      .from(debates),
    db
      .select()
      .from(ballots)
      .where(and(eq(ballots.status, "accepted"), eq(ballots.discarded, false))),
    loadPhotoUrls(),
    loadLogoUrls(),
  ]);

  const divisionById = new Map(divisionRows.map((d) => [d.id, d]));
  const logoOf = (teamId: string | null) => {
    const institutionId = teamId ? teamMap.get(teamId)?.institutionId : null;
    return institutionId ? (logos.get(institutionId) ?? null) : null;
  };
  const userName = new Map(users.map((u) => [u.id, u.name]));
  const profileName = new Map(profiles.map((p) => [p.id, userName.get(p.userId) ?? p.id]));
  const teamMap = new Map(teamRows.map((t) => [t.id, t]));
  const roomMap = new Map(roomRows.map((r) => [r.id, r]));
  const averages = teamAverages(allDebates, confirmedBallots);

  const inRound = new Set(debateRows.map((d) => d.id));
  const seatsByDebate = new Map<string, AllocationSeat[]>();
  const otherRoundDebates = new Map<string, number>();
  for (const a of allAssignments) {
    if (!inRound.has(a.debateId)) {
      otherRoundDebates.set(a.adjudicatorId, (otherRoundDebates.get(a.adjudicatorId) ?? 0) + 1);
      continue;
    }
    const list = seatsByDebate.get(a.debateId) ?? [];
    list.push({
      adjudicatorId: a.adjudicatorId,
      name: profileName.get(a.adjudicatorId) ?? a.adjudicatorId,
      role: toRole(a.role),
      overridden: a.overridden,
    });
    seatsByDebate.set(a.debateId, list);
  }

  const venueList = venueRows
    .map((v): AllocationVenue => {
      const date = venueDebateDate(round.date, v.rosterDay);
      // With nothing to tell days apart, treat venues as sharing one.
      const dayKey = date ? formatLocalDate(date) : (v.rosterDay ?? "unknown");
      const cells = debateRows
        .filter((d) => d.venueId === v.id)
        .map((d): AllocationCell => {
          const teamIds = [d.affirmativeTeamId, d.negativeTeamId];
          const scores = teamIds.flatMap((id) => (id ? (averages.get(id) ?? []) : []));
          return {
            debateId: d.id,
            venueId: v.id,
            venueName: v.name,
            dayKey,
            roomId: d.roomId,
            roomLabel: (d.roomId && roomMap.get(d.roomId)?.identifier) || "No room",
            timeslotId: d.timeslotId,
            affirmative: d.affirmativeTeamName,
            negative: d.negativeTeamName,
            affirmativeTeamId: d.affirmativeTeamId,
            negativeTeamId: d.negativeTeamId,
            affirmativeLogo: logoOf(d.affirmativeTeamId),
            negativeLogo: logoOf(d.negativeTeamId),
            institutionIds: teamIds.flatMap((id) => (id && teamMap.get(id)?.institutionId) || []),
            strength: scores.length
              ? scores.reduce((sum, n) => sum + n, 0) / scores.length
              : null,
            bracket: d.bracket ?? 0,
            division: d.divisionId ? (divisionById.get(d.divisionId)?.name ?? null) : null,
            divisionChipColor: d.divisionId
              ? (divisionById.get(d.divisionId)?.chipColor ?? null)
              : null,
            seats: sortPanel(seatsByDebate.get(d.id) ?? []),
          };
        });
      return {
        id: v.id,
        name: v.name,
        day:
          date?.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" }) ??
          null,
        dayKey,
        rooms: roomRows
          .filter((r) => r.venueId === v.id)
          .sort((a, b) => a.identifier.localeCompare(b.identifier, undefined, { numeric: true }))
          .map((r) => ({ id: r.id, identifier: r.identifier })),
        cells,
      };
    })
    .filter((v) => v.cells.length > 0)
    .sort((a, b) => a.dayKey.localeCompare(b.dayKey) || a.name.localeCompare(b.name));

  const placements = new Map<string, Placement[]>();
  for (const cell of venueList.flatMap((v) => v.cells)) {
    if (!cell.timeslotId) continue;
    for (const seat of cell.seats) {
      const list = placements.get(seat.adjudicatorId) ?? [];
      list.push({
        debateId: cell.debateId,
        venueId: cell.venueId,
        venueName: cell.venueName,
        dayKey: cell.dayKey,
        timeslotId: cell.timeslotId,
        roomLabel: cell.roomLabel,
      });
      placements.set(seat.adjudicatorId, list);
    }
  }

  const adjudicators = profiles
    .filter((p) => p.active)
    .map((p): AllocationAdjudicator => {
      const answers = availRows.filter((a) => a.adjudicatorId === p.id);
      const mine = conflicts.filter((c) => c.adjudicatorId === p.id);
      return {
        id: p.id,
        name: profileName.get(p.id)!,
        rating: p.rating,
        photoUrl: photos.get(p.id) ?? null,
        conflictInstitutionIds: mine.flatMap((c) => c.institutionId ?? []),
        conflictTeamIds: mine.flatMap((c) => c.teamId ?? []),
        unavailable: answers
          .filter((a) => !a.available)
          .map((a) => availabilityKey(a.venueId, a.timeslotId)),
        answeredVenueIds: [...new Set(answers.map((a) => a.venueId))],
        placements: placements.get(p.id) ?? [],
        otherRoundDebates: otherRoundDebates.get(p.id) ?? 0,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    round,
    panelSize: config.panelSize,
    timeslots: slotRows.map((s) => ({ id: s.id, startsAt: s.startsAt, sortOrder: s.sortOrder })),
    venues: venueList,
    adjudicators,
  };
}
