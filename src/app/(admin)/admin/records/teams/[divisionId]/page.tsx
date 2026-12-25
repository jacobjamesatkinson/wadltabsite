import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { institutions, normalizeCompetitionConfig, teams, venues } from "@/db/schema";
import { PageHeader } from "@/components/page-header";
import { ensureSiteCompetition } from "@/lib/competition";
import { compareTeamNames } from "@/lib/teams/display-name";
import { rankTeamGroup, teamNameOf } from "@/lib/teams/ranks";
import { RecordsDivisionTabs } from "../../division-tabs";
import {
  loadRecordDivisions,
  recordDivisionTabs,
  UNASSIGNED_DIVISION,
} from "../../load-divisions";
import { TeamsRecordsTable } from "../../teams-records-table";

export default async function TeamRecordsPage({
  params,
}: {
  params: Promise<{ divisionId: string }>;
}) {
  const { divisionId } = await params;
  const competition = await ensureSiteCompetition();
  const [teamRows, institutionRows, divisionRows, venueRows] = await Promise.all([
    db.select().from(teams).where(eq(teams.competitionId, competition.id)),
    db.select().from(institutions),
    loadRecordDivisions(competition.id),
    db.select().from(venues),
  ]);

  const active = teamRows.filter((team) => team.status === "active");
  const tabs = recordDivisionTabs(
    divisionRows,
    active.some((team) => !team.divisionId)
  );
  if (!tabs.some((tab) => tab.id === divisionId)) notFound();

  const institutionById = new Map(institutionRows.map((institution) => [institution.id, institution]));
  const venueById = new Map(venueRows.map((venue) => [venue.id, venue.name]));
  const config = normalizeCompetitionConfig(competition.config);
  const nameOf = (team: (typeof teamRows)[number]) =>
    teamNameOf(team, team.institutionId ? institutionById.get(team.institutionId) : undefined);

  const divisionRanks = new Map<string, ReturnType<typeof rankTeamGroup>>();
  const venueRanks = new Map<string, ReturnType<typeof rankTeamGroup>>();

  const byDivision = new Map<string, typeof active>();
  for (const team of active) {
    const key = team.divisionId ?? "";
    const group = byDivision.get(key) ?? [];
    group.push(team);
    byDivision.set(key, group);
  }
  for (const [groupId, group] of byDivision) {
    divisionRanks.set(groupId, rankTeamGroup(group, nameOf, config));
    const byVenue = new Map<string, typeof active>();
    for (const team of group) {
      if (!team.venueId) continue;
      const venueGroup = byVenue.get(team.venueId) ?? [];
      venueGroup.push(team);
      byVenue.set(team.venueId, venueGroup);
    }
    for (const [venueId, venueGroup] of byVenue) {
      venueRanks.set(`${groupId}:${venueId}`, rankTeamGroup(venueGroup, nameOf, config));
    }
  }

  const rows = active
    .filter((team) =>
      divisionId === UNASSIGNED_DIVISION ? !team.divisionId : team.divisionId === divisionId
    )
    .map((team) => {
      const institution = team.institutionId ? institutionById.get(team.institutionId) : undefined;
      const divisionRank = divisionRanks.get(team.divisionId ?? "")?.get(team.id);
      const venueRank =
        team.venueId != null
          ? venueRanks.get(`${team.divisionId ?? ""}:${team.venueId}`)?.get(team.id)
          : undefined;
      return {
        id: team.id,
        name: nameOf(team),
        institution: institution?.name ?? "—",
        venue: team.venueId ? (venueById.get(team.venueId) ?? "—") : "—",
        divisionRank: divisionRank?.rank ?? null,
        venueRank: venueRank?.rank ?? null,
      };
    })
    .sort(
      (a, b) =>
        (a.divisionRank ?? 9999) - (b.divisionRank ?? 9999) || compareTeamNames(a.name, b.name)
    );

  return (
    <div className="space-y-4">
      <PageHeader title="Teams" />
      <RecordsDivisionTabs
        basePath="/admin/records/teams"
        tabs={tabs}
        currentId={divisionId}
      />
      <TeamsRecordsTable rows={rows} />
    </div>
  );
}
