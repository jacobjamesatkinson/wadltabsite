import { Tag } from "@/components/antd";
import { PageHeader } from "@/components/page-header";
import { StaticTable } from "@/components/static-table";
import { loadTeamPortal, loadTeamPortalResults } from "@/lib/team-portal/load";

export default async function TeamPortalResultsPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const ctx = await loadTeamPortal(token);
  const rows = await loadTeamPortalResults(ctx.team.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Results"
        description={`${ctx.displayName} · ${ctx.team.wins}–${ctx.team.losses}`}
      />
      <StaticTable
        ariaLabel="Your results"
        emptyText="No confirmed results yet"
        columns={[
          { title: "Round" },
          { title: "Opponent" },
          { title: "Result" },
          { title: "Margin" },
        ]}
        rows={rows.map((row) => ({
          key: row.id,
          cells: [
            row.roundName,
            row.opponent,
            row.outcome === "won" ? <Tag color="success">Won</Tag> : <Tag color="error">Lost</Tag>,
            row.margin ?? "—",
          ],
        }))}
      />
    </div>
  );
}
