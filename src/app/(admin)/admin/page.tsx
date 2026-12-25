import { StaticTable } from "@/components/static-table";
import { db } from "@/db";
import { PageHeader } from "@/components/page-header";
import { LinkButton } from "@/components/link-button";
import { StatStrip } from "@/components/stat-strip";
import { StatusTag } from "@/components/status-tag";
import { ensureSiteCompetition, getSiteRounds } from "@/lib/competition";

export default async function AdminOverviewPage() {
  const [competition, rounds, teamCount, institutionCount] = await Promise.all([
    ensureSiteCompetition(),
    getSiteRounds(),
    db.query.teams.findMany().then((r) => r.length),
    db.query.institutions.findMany().then((r) => r.length),
  ]);

  const draftRounds = rounds.filter((r) => r.drawStatus === "draft");
  const firstRound = rounds[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description={`${competition.name} ${competition.season}`}
        actions={
          firstRound ? (
            <LinkButton type="primary" href={`/admin/rounds/${firstRound.id}/availability`}>
              Open rounds
            </LinkButton>
          ) : (
            <LinkButton type="primary" href="/admin/settings">
              General settings
            </LinkButton>
          )
        }
      />
      <StatStrip
        items={[
          { label: "Institutions", value: institutionCount },
          { label: "Teams", value: teamCount },
          { label: "Rounds", value: rounds.length },
          { label: "Draft draws", value: draftRounds.length, warn: draftRounds.length > 0 },
        ]}
      />
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Rounds</h2>
        <StaticTable
          ariaLabel="Rounds"
          emptyText="No rounds yet. Add one on the Rounds page."
          columns={[{ title: "Round" }, { title: "Draw status" }, { title: "Actions", align: "end" }]}
          rows={rounds.map((r) => ({
            key: r.id,
            cells: [
              r.name,
              <StatusTag key="status" status={r.drawStatus} label={r.drawStatus === "none" ? "No draw" : undefined} />,
              <LinkButton key="open" href={`/admin/rounds/${r.id}/availability`} size="small">
                Availability
              </LinkButton>,
            ],
          }))}
        />
      </div>
    </div>
  );
}
