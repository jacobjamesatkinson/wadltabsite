import { StaticTable } from "@/components/static-table";
import { db } from "@/db";
import { PageHeader } from "@/components/page-header";
import { LinkButton } from "@/components/link-button";
import { SectionCards } from "@/components/section-cards";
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
        description={`${competition.name} · ${competition.season}`}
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
      <SectionCards
        cards={[
          {
            label: "Competition",
            value: competition.name,
            hint: competition.status,
          },
          {
            label: "Institutions",
            value: institutionCount,
            hint: "Participating schools",
          },
          {
            label: "Teams",
            value: teamCount,
            hint: "Registered for this competition",
          },
          {
            label: "Draft draws",
            value: draftRounds.length,
            badge: draftRounds.length > 0 ? "Needs review" : "Clear",
            hint: `${rounds.length} rounds total`,
          },
        ]}
      />
      <div className="space-y-3">
        <h2 className="text-sm font-semibold">Rounds</h2>
        <StaticTable
          ariaLabel="Rounds"
          emptyText="No rounds yet — add them under the Rounds menu"
          columns={[{ title: "Round" }, { title: "Draw status" }, { title: "Open", align: "end" }]}
          rows={rounds.map((r) => ({
            key: r.id,
            cells: [
              r.name,
              r.drawStatus,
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
