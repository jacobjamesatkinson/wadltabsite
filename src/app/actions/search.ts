"use server";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { adjudicatorProfiles, user } from "@/db/schema";
import { action, UserError } from "@/lib/action";
import { getAuthContext } from "@/lib/auth/session";
import { ensureSiteCompetition } from "@/lib/competition";
import { requirePermission } from "@/lib/permissions";
import { compareTeamNames, formatTeamDisplayName } from "@/lib/teams/display-name";

const LIMIT = 6;

export type SearchHit = { href: string; label: string; detail?: string };
export type SearchGroup = { title: string; hits: SearchHit[] };

/** Teams, speakers, adjudicators and venues whose name contains the text. */
export const searchSite = action(async (text: string): Promise<SearchGroup[]> => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "admin:manage");
  const q = String(text).trim().toLowerCase();
  if (!q) return [];

  const competition = await ensureSiteCompetition();
  const [teams, institutions, divisions, speakerRows, adjudicators, venues] = await Promise.all([
    db.query.teams.findMany({ where: (t, { eq: e }) => e(t.competitionId, competition.id) }),
    db.query.institutions.findMany(),
    db.query.divisions.findMany({ where: (t, { eq: e }) => e(t.competitionId, competition.id) }),
    db.query.speakers.findMany(),
    db
      .select({ id: adjudicatorProfiles.id, name: user.name, email: user.email })
      .from(adjudicatorProfiles)
      .innerJoin(user, eq(user.id, adjudicatorProfiles.userId)),
    db.query.venues.findMany(),
  ]);
  const institutionById = new Map(institutions.map((i) => [i.id, i]));
  const divisionById = new Map(divisions.map((d) => [d.id, d.name]));
  const teamById = new Map(teams.map((team) => [team.id, team]));

  const pick = (hits: Array<SearchHit & { match: string }>) =>
    hits
      .filter((hit) => hit.match.toLowerCase().includes(q))
      .sort((a, b) => compareTeamNames(a.label, b.label))
      .slice(0, LIMIT)
      .map(({ href, label, detail }) => ({ href, label, detail }));

  return [
    {
      title: "Teams",
      hits: pick(
        teams.map((t) => {
          const institution = t.institutionId ? institutionById.get(t.institutionId) : undefined;
          const label = formatTeamDisplayName(t, institution);
          return {
            href: `/admin/teams/${t.id}`,
            label,
            detail: t.divisionId ? divisionById.get(t.divisionId) : undefined,
            match: `${label} ${institution?.name ?? ""}`,
          };
        })
      ),
    },
    {
      title: "Speakers",
      hits: pick(
        speakerRows.flatMap((speaker) => {
          const team = teamById.get(speaker.teamId);
          if (!team) return [];
          const institution = team.institutionId ? institutionById.get(team.institutionId) : undefined;
          const teamName = formatTeamDisplayName(team, institution);
          return [
            {
              href: `/admin/teams/${team.id}`,
              label: speaker.name,
              detail: teamName,
              match: `${speaker.name} ${teamName} ${institution?.name ?? ""}`,
            },
          ];
        })
      ),
    },
    {
      title: "Adjudicators",
      hits: pick(
        adjudicators.map((a) => ({
          href: `/admin/adjudicators/${a.id}`,
          label: a.name,
          detail: a.email,
          match: a.name,
        }))
      ),
    },
    {
      title: "Venues",
      hits: pick(
        venues.map((v) => ({
          href: `/admin/venues#${v.id}`,
          label: v.name,
          detail: v.address ?? undefined,
          match: v.name,
        }))
      ),
    },
  ].filter((group) => group.hits.length > 0);
});
