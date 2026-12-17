import { PageHeader } from "@/components/page-header";
import { StaticTable } from "@/components/static-table";
import { loadTeamPortal, loadTeamPortalDraw } from "@/lib/team-portal/load";

export default async function TeamPortalDrawPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const ctx = await loadTeamPortal(token);
  const rows = await loadTeamPortalDraw(ctx.team.id);

  return (
    <div className="space-y-6">
      <PageHeader title="Draw" description="Your published debates across all rounds" />
      <StaticTable
        ariaLabel="Your debates"
        emptyText="No published debates for this team yet"
        columns={[
          { title: "Round" },
          { title: "Date" },
          { title: "Venue" },
          { title: "Time" },
          { title: "Room" },
          { title: "Side" },
          { title: "Opponent" },
          { title: "Adjudicator" },
        ]}
        rows={rows.map((row) => ({
          key: row.id,
          cells: [
            row.roundName,
            row.date,
            row.venue,
            row.timeslot,
            row.room,
            row.side,
            row.opponent,
            row.adjudicators,
          ],
        }))}
      />
    </div>
  );
}
