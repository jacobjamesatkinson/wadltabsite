import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  ballots,
  debates,
  divisions,
  institutions,
  rounds,
  speakerScores,
  speakers,
  teams,
  venues,
} from "@/db/schema";
import { fromHundredths } from "@/lib/ballots/validate";
import { ensureSiteCompetition } from "@/lib/competition";
import { compareTeamNames, formatTeamDisplayName } from "@/lib/teams/display-name";
import type { SpeakerRound } from "@/lib/speakers/format";

export type { SpeakerRound };

export type SpeakerRecord = {
  id: string;
  name: string;
  teamId: string;
  teamName: string;
  divisionId: string | null;
  division: string;
  institution: string;
  venueId: string | null;
  venue: string;
  speeches: number;
  average: number | null;
  deviation: number | null;
  divisionRank: number | null;
  divisionRankOf: number | null;
  venueRank: number | null;
  venueRankOf: number | null;
  rounds: SpeakerRound[];
};

const mean = (list: number[]) => list.reduce((sum, n) => sum + n, 0) / list.length;

function deviationOf(scores: number[], average: number) {
  if (scores.length < 2) return null;
  return Math.sqrt(scores.reduce((sum, n) => sum + (n - average) ** 2, 0) / scores.length);
}

function rankSpeakers(group: SpeakerRecord[]) {
  const ranked = group
    .filter((speaker) => speaker.average != null)
    .sort(
      (a, b) =>
        (b.average ?? 0) - (a.average ?? 0) ||
        b.speeches - a.speeches ||
        a.name.localeCompare(b.name) ||
        a.id.localeCompare(b.id, undefined, { numeric: true })
    );
  return new Map(ranked.map((speaker, index) => [speaker.id, index + 1]));
}

/** Confirmed, non-duplicate speeches, with division and venue speaker ranks. */
export async function loadSpeakerRecords(): Promise<SpeakerRecord[]> {
  const competition = await ensureSiteCompetition();
  const [speakerRows, teamRows, institutionRows, divisionRows, venueRows, debateRows, roundRows, ballotRows] =
    await Promise.all([
      db.select().from(speakers),
      db.select().from(teams).where(eq(teams.competitionId, competition.id)),
      db.select().from(institutions),
      db.select().from(divisions).where(eq(divisions.competitionId, competition.id)),
      db.select().from(venues),
      db.select().from(debates),
      db.select().from(rounds).where(eq(rounds.competitionId, competition.id)),
      db
        .select()
        .from(ballots)
        .where(and(eq(ballots.status, "accepted"), eq(ballots.discarded, false))),
    ]);

  const confirmed = new Map<string, (typeof ballotRows)[number]>();
  for (const ballot of ballotRows) {
    const previous = confirmed.get(ballot.debateId);
    if (!previous || ballot.version > previous.version) confirmed.set(ballot.debateId, ballot);
  }
  const ballotIds = [...confirmed.values()].map((ballot) => ballot.id);
  const scoreRows = ballotIds.length
    ? await db.select().from(speakerScores).where(inArray(speakerScores.ballotId, ballotIds))
    : [];

  const teamById = new Map(teamRows.map((team) => [team.id, team]));
  const institutionById = new Map(institutionRows.map((institution) => [institution.id, institution]));
  const divisionById = new Map(divisionRows.map((division) => [division.id, division.name]));
  const venueById = new Map(venueRows.map((venue) => [venue.id, venue.name]));
  const debateById = new Map(debateRows.map((debate) => [debate.id, debate]));
  const roundById = new Map(roundRows.map((round) => [round.id, round]));

  const speakerTeam = new Map(speakerRows.map((speaker) => [speaker.id, speaker.teamId]));
  const scoresBySpeaker = new Map<string, number[]>();
  const roundsBySpeaker = new Map<string, SpeakerRound[]>();
  for (const score of scoreRows) {
    if (!score.speakerId || score.ghost) continue;
    // A score only counts for the team it was recorded against.
    if (speakerTeam.get(score.speakerId) !== score.teamId) continue;
    const debate = debateById.get(score.debateId);
    const round = debate ? roundById.get(debate.roundId) : undefined;
    const list = scoresBySpeaker.get(score.speakerId) ?? [];
    list.push(fromHundredths(score.scoreHundredths));
    scoresBySpeaker.set(score.speakerId, list);
    if (debate && round) {
      const spoken = roundsBySpeaker.get(score.speakerId) ?? [];
      if (!spoken.some((item) => item.debateId === debate.id)) {
        spoken.push({
          debateId: debate.id,
          round: round.name,
          roundNumber: round.number,
        });
      }
      roundsBySpeaker.set(score.speakerId, spoken);
    }
  }

  const records: SpeakerRecord[] = speakerRows.flatMap((speaker) => {
    const team = teamById.get(speaker.teamId);
    if (!team) return [];
    const scores = scoresBySpeaker.get(speaker.id) ?? [];
    const average = scores.length > 0 ? mean(scores) : null;
    const institution = team.institutionId ? institutionById.get(team.institutionId) : undefined;
    return [
      {
        id: speaker.id,
        name: speaker.name,
        teamId: team.id,
        teamName: formatTeamDisplayName(team, institution),
        divisionId: team.divisionId,
        division: team.divisionId ? (divisionById.get(team.divisionId) ?? "—") : "—",
        institution: institution?.name ?? "—",
        venueId: team.venueId,
        venue: team.venueId ? (venueById.get(team.venueId) ?? "—") : "—",
        speeches: scores.length,
        average,
        deviation: average == null ? null : deviationOf(scores, average),
        divisionRank: null,
        divisionRankOf: null,
        venueRank: null,
        venueRankOf: null,
        rounds: (roundsBySpeaker.get(speaker.id) ?? []).sort(
          (a, b) => a.roundNumber - b.roundNumber || a.round.localeCompare(b.round)
        ),
      },
    ];
  });

  const byDivision = new Map<string, SpeakerRecord[]>();
  const byVenue = new Map<string, SpeakerRecord[]>();
  for (const record of records) {
    const divisionKey = record.divisionId ?? "";
    const divisionGroup = byDivision.get(divisionKey) ?? [];
    divisionGroup.push(record);
    byDivision.set(divisionKey, divisionGroup);
    if (record.venueId) {
      const venueKey = `${divisionKey}:${record.venueId}`;
      const venueGroup = byVenue.get(venueKey) ?? [];
      venueGroup.push(record);
      byVenue.set(venueKey, venueGroup);
    }
  }

  for (const group of byDivision.values()) {
    const ranks = rankSpeakers(group);
    const of = ranks.size;
    for (const speaker of group) {
      speaker.divisionRank = ranks.get(speaker.id) ?? null;
      speaker.divisionRankOf = speaker.divisionRank == null ? null : of;
    }
  }
  for (const group of byVenue.values()) {
    const ranks = rankSpeakers(group);
    const of = ranks.size;
    for (const speaker of group) {
      speaker.venueRank = ranks.get(speaker.id) ?? null;
      speaker.venueRankOf = speaker.venueRank == null ? null : of;
    }
  }

  return records.sort(
    (a, b) =>
      compareTeamNames(a.teamName, b.teamName) ||
      a.name.localeCompare(b.name) ||
      a.id.localeCompare(b.id, undefined, { numeric: true })
  );
}

