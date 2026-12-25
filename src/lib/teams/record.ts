import type { ballots, CompetitionConfig, debates, teams } from "@/db/schema";
import { compareTeams } from "@/lib/draw/rank";

type Team = typeof teams.$inferSelect;
type Debate = Pick<
  typeof debates.$inferSelect,
  "id" | "affirmativeTeamId" | "negativeTeamId"
>;
type Ballot = Pick<
  typeof ballots.$inferSelect,
  "debateId" | "status" | "discarded" | "affirmativePoints" | "negativePoints"
>;

export type ScoreSummary = {
  /** Mean team total across confirmed ballots. */
  average: number | null;
  /** Spread of those totals; needs two results. */
  deviation: number | null;
  /** Draw strength: every opponent's speaker points added up, as the draw generator does it. */
  drawStrength: number | null;
};

/** Every team's totals from confirmed ballots, by team ID. */
function confirmedTotals(allDebates: Debate[], allBallots: Ballot[]): Map<string, number[]> {
  const confirmed = new Map(
    allBallots.filter((b) => b.status === "accepted" && !b.discarded).map((b) => [b.debateId, b])
  );
  const totals = new Map<string, number[]>();
  const add = (id: string | null, points: number | null) => {
    if (!id || points == null) return;
    const list = totals.get(id);
    if (list) list.push(points);
    else totals.set(id, [points]);
  };
  for (const d of allDebates) {
    const ballot = confirmed.get(d.id);
    if (!ballot) continue;
    add(d.affirmativeTeamId, ballot.affirmativePoints);
    add(d.negativeTeamId, ballot.negativePoints);
  }
  return totals;
}

const mean = (list: number[]) => list.reduce((sum, n) => sum + n, 0) / list.length;

/** Average total score of every team with a confirmed result, by team ID. */
export function teamAverages(allDebates: Debate[], allBallots: Ballot[]): Map<string, number> {
  return new Map(
    [...confirmedTotals(allDebates, allBallots)].map(([id, list]) => [id, mean(list)])
  );
}

export function summariseScores(
  teamId: string,
  allDebates: Debate[],
  allBallots: Ballot[]
): ScoreSummary {
  const totals = confirmedTotals(allDebates, allBallots);
  const opponents: string[] = [];
  for (const d of allDebates) {
    if (d.affirmativeTeamId === teamId && d.negativeTeamId) opponents.push(d.negativeTeamId);
    if (d.negativeTeamId === teamId && d.affirmativeTeamId) opponents.push(d.affirmativeTeamId);
  }

  const own = totals.get(teamId) ?? [];
  const average = own.length > 0 ? mean(own) : null;
  const deviation =
    average != null && own.length > 1
      ? Math.sqrt(own.reduce((sum, n) => sum + (n - average) ** 2, 0) / own.length)
      : null;
  const opponentTotals = opponents.flatMap((id) => totals.get(id) ?? []);
  const drawStrength =
    opponentTotals.length > 0 ? opponentTotals.reduce((sum, n) => sum + n, 0) : null;
  return { average, deviation, drawStrength };
}

/** "3 of 12" within a group, ordered as the draw orders teams. Null until someone has a result. */
export function rankWithin(
  teamId: string,
  group: Team[],
  nameOf: (team: Team) => string,
  config: CompetitionConfig
): string | null {
  if (group.every((t) => t.wins + t.losses === 0)) return null;
  const ranked = group
    .map((t) => ({
      id: t.id,
      name: nameOf(t),
      wins: t.wins,
      byes: t.byes,
      speaks: t.speakerPoints,
      drawStrengthWins: 0,
    }))
    .sort((a, b) => compareTeams(a, b, config));
  const position = ranked.findIndex((t) => t.id === teamId);
  return position < 0 ? null : `${position + 1} of ${ranked.length}`;
}
