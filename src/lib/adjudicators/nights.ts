import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  adjudicatorAssignments,
  adjudicatorAvailability,
  competitionTimeslots,
  debates,
  rooms,
  rounds,
  venues,
} from "@/db/schema";
import { ensureSiteCompetition } from "@/lib/competition";
import { formatLocalDate, venueDebateDate } from "@/lib/roster/dates";
import { formatTimeslotTime } from "@/lib/timeslots/format";

export type NightSlot = {
  id: string;
  time: string;
  available: boolean;
  /** Room they are judging in at this time. */
  judgingIn: string | null;
};

/** One venue's debates in one round, all on one evening. */
export type Night = {
  key: string;
  /** YYYY-MM-DD */
  date: string;
  roundId: string;
  roundName: string;
  venueId: string;
  venueName: string;
  /** False until they have given an answer for this night. */
  answered: boolean;
  slots: NightSlot[];
};

/**
 * Every night an adjudicator could judge, with what they have said about it. Without
 * `showDrafts`, debates they are placed in stay hidden until the draw is released.
 */
export async function loadNights(
  adjudicatorId: string,
  { showDrafts }: { showDrafts: boolean }
): Promise<{ nights: Night[]; undatedRounds: string[] }> {
  const competition = await ensureSiteCompetition();
  const [roundRows, venueRows, slotRows, debateRows, answers, placements] = await Promise.all([
    db
      .select()
      .from(rounds)
      .where(eq(rounds.competitionId, competition.id))
      .orderBy(asc(rounds.number)),
    db.select().from(venues).where(eq(venues.status, "active")).orderBy(asc(venues.name)),
    db
      .select()
      .from(competitionTimeslots)
      .where(eq(competitionTimeslots.competitionId, competition.id))
      .orderBy(asc(competitionTimeslots.sortOrder), asc(competitionTimeslots.startsAt)),
    db
      .select({ roundId: debates.roundId, venueId: debates.venueId, timeslotId: debates.timeslotId })
      .from(debates),
    db
      .select()
      .from(adjudicatorAvailability)
      .where(eq(adjudicatorAvailability.adjudicatorId, adjudicatorId)),
    db
      .select({
        roundId: debates.roundId,
        venueId: debates.venueId,
        timeslotId: debates.timeslotId,
        room: rooms.identifier,
      })
      .from(adjudicatorAssignments)
      .innerJoin(debates, eq(debates.id, adjudicatorAssignments.debateId))
      .leftJoin(rooms, eq(rooms.id, debates.roomId))
      .where(eq(adjudicatorAssignments.adjudicatorId, adjudicatorId)),
  ]);

  const nights = roundRows.flatMap((round) => {
    const drawn = debateRows.filter((d) => d.roundId === round.id);
    return venueRows.flatMap((venue): Night[] => {
      const date = venueDebateDate(round.date, venue.rosterDay);
      if (!date) return [];
      // Once there is a draw, only offer the times this venue is using.
      const used = new Set(drawn.filter((d) => d.venueId === venue.id).map((d) => d.timeslotId));
      const slots = drawn.length > 0 ? slotRows.filter((s) => used.has(s.id)) : slotRows;
      if (slots.length === 0) return [];

      const matches = (x: { roundId: string; venueId: string | null }) =>
        x.roundId === round.id && x.venueId === venue.id;
      const mine = answers.filter(matches);
      const judging =
        showDrafts || round.drawStatus === "published" ? placements.filter(matches) : [];
      return [
        {
          key: `${round.id}|${venue.id}`,
          date: formatLocalDate(date),
          roundId: round.id,
          roundName: round.name,
          venueId: venue.id,
          venueName: venue.name,
          answered: mine.length > 0,
          slots: slots.map((s) => {
            const placed = judging.find((p) => p.timeslotId === s.id);
            return {
              id: s.id,
              time: formatTimeslotTime(s.startsAt),
              available: mine.find((a) => a.timeslotId === s.id)?.available ?? true,
              judgingIn: placed ? (placed.room ?? "a room to be confirmed") : null,
            };
          }),
        },
      ];
    });
  });

  return {
    nights: nights.sort(
      (a, b) => a.date.localeCompare(b.date) || a.venueName.localeCompare(b.venueName)
    ),
    undatedRounds: roundRows.filter((r) => !r.date).map((r) => r.name),
  };
}
