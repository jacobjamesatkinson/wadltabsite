import Link from "next/link";
import { StaticTable } from "@/components/static-table";
import { StatusTag } from "@/components/status-tag";

export function ConflictsPanel({
  adjudicators,
  teams,
}: {
  adjudicators: Array<{ id: string; name: string; appliesTo: string; reason: string | null }>;
  /** Teams from the same school in this division, which the draw avoids pairing. */
  teams: Array<{ id: string; name: string }>;
}) {
  return (
    <div className="grid items-start gap-3 lg:grid-cols-2">
      <section className="flex min-w-0 flex-col gap-2 rounded-lg bg-white p-4">
        <h2 className="text-[15px] font-semibold">Adjudicators</h2>
        <StaticTable
          bare
          ariaLabel="Adjudicator conflicts"
          emptyText="No adjudicator conflicts."
          columns={[{ title: "Name" }, { title: "Conflict with" }, { title: "Reason" }]}
          rows={adjudicators.map((a) => ({
            key: a.id,
            cells: [a.name, a.appliesTo, a.reason ?? "—"],
          }))}
        />
      </section>
      <section className="flex min-w-0 flex-col gap-2 rounded-lg bg-white p-4">
        <h2 className="text-[15px] font-semibold">Teams from the same school</h2>
        <StaticTable
          bare
          ariaLabel="Teams from the same school"
          emptyText="No other teams from this school in the division."
          columns={[{ title: "Team" }]}
          rows={teams.map((t) => ({
            key: t.id,
            cells: [
              <Link key="team" href={`/admin/teams/${t.id}`}>
                {t.name}
              </Link>,
            ],
          }))}
        />
      </section>
    </div>
  );
}

export function PostponementsPanel({
  requests,
}: {
  requests: Array<{
    id: string;
    round: string;
    opponent: string;
    reason: string;
    requestedBy: string;
    status: string;
  }>;
}) {
  return (
    <StaticTable
      ariaLabel="Postponement requests"
      emptyText="No postponement requests for this team."
      columns={[
        { title: "Round" },
        { title: "Opponent" },
        { title: "Reason" },
        { title: "Requested by" },
        { title: "Status" },
      ]}
      rows={requests.map((r) => ({
        key: r.id,
        cells: [
          r.round,
          r.opponent,
          r.reason,
          r.requestedBy,
          <StatusTag key="status" status={r.status} />,
        ],
      }))}
    />
  );
}
