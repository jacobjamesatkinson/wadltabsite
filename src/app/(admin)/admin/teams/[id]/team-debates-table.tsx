import Link from "next/link";
import { StaticTable } from "@/components/static-table";
import { StatusTag } from "@/components/status-tag";

export type TeamDebateRow = {
  id: string;
  round: string;
  date: string;
  room: string | null;
  side: "Aff" | "Neg";
  opponent: { id: string; name: string } | null;
  result: string;
  /** Null when a side is empty, because no ballot can be entered yet. */
  ballot: { href: string; label: string } | null;
  adjudicators: Array<{ id: string; name: string; suffix: string }>;
};

const muted = (text: string) => <span className="text-muted-foreground">{text}</span>;

/** Every debate this team is in, in round order. */
export function TeamDebates({ debates }: { debates: TeamDebateRow[] }) {
  return (
    <section className="flex flex-col gap-2 rounded-lg bg-white p-4">
      <h2 className="text-base leading-[normal] font-semibold">Debates</h2>
      <StaticTable
        bare
        ariaLabel="Debates"
        emptyText="This team is not in any draws yet."
        className="[&_.ant-table-tbody_.ant-table-cell]:py-2! [&_.ant-table-tbody_.ant-table-cell]:leading-[normal]"
        columns={[
          { title: "Round", width: 88 },
          { title: "Date", width: 196 },
          { title: "Room", width: 72 },
          { title: "Side", width: 64 },
          { title: "Opponent", width: 308 },
          { title: "Result", width: 132 },
          { title: "Adjudicator", width: 308 },
        ]}
        rows={debates.map((d) => ({
          key: d.id,
          cells: [
            <Link key="round" href={`/admin/debates/${d.id}`} aria-label={`${d.round} debate`}>
              {d.round}
            </Link>,
            d.date,
            d.room ?? muted("—"),
            d.side,
            d.opponent ? (
              <Link key="opponent" href={`/admin/teams/${d.opponent.id}`}>
                {d.opponent.name}
              </Link>
            ) : (
              muted("No opponent yet")
            ),
            <div key="result" className="flex flex-col items-start gap-px">
              <StatusTag status={d.result} />
              {d.ballot ? (
                <Link href={d.ballot.href} className="text-xs font-normal!">
                  {d.ballot.label}
                </Link>
              ) : null}
            </div>,
            d.adjudicators.length > 0
              ? d.adjudicators.map((a, i) => (
                  <span key={a.id}>
                    <Link
                      href={`/admin/adjudicators/${a.id}`}
                      className="plain-link"
                    >
                      {a.name}
                      {a.suffix}
                    </Link>
                    {i < d.adjudicators.length - 1 ? ", " : ""}
                  </span>
                ))
              : muted("None assigned"),
          ],
        }))}
      />
    </section>
  );
}
