import type { CompetitionConfig, teams } from "@/db/schema";
import { compareTeams } from "@/lib/draw/rank";
import { formatTeamDisplayName } from "@/lib/teams/display-name";

type Team = typeof teams.$inferSelect;

export type TeamRank = {
  rank: number | null;
  of: number | null;
};

/** Rank every team in a group the same way the draw orders them. */
export function rankTeamGroup(
  group: Team[],
  nameOf: (team: Team) => string,
  config: CompetitionConfig
): Map<string, TeamRank> {
  const ranks = new Map<string, TeamRank>();
  if (group.every((team) => team.wins + team.losses === 0)) {
    for (const team of group) ranks.set(team.id, { rank: null, of: null });
    return ranks;
  }
  const ordered = group
    .map((team) => ({
      id: team.id,
      name: nameOf(team),
      wins: team.wins,
      byes: team.byes,
      speaks: team.speakerPoints,
      drawStrengthWins: 0,
    }))
    .sort((a, b) => compareTeams(a, b, config));
  ordered.forEach((team, index) => {
    ranks.set(team.id, { rank: index + 1, of: ordered.length });
  });
  return ranks;
}

export function teamNameOf(
  team: Team,
  institution: { name: string; shortName: string } | undefined
) {
  return formatTeamDisplayName(team, institution);
}
