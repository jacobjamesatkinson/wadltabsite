import { StatusTag } from "@/components/status-tag";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { debates, institutions, postponementRequests, rounds, user } from "@/db/schema";
import { PageHeader } from "@/components/page-header";
import { StaticTable } from "@/components/static-table";
import { requirePerm } from "@/lib/auth/session";
import { PostponementDecision } from "./postponement-decision";

export default async function AdminPostponementsPage() {
  await requirePerm("postponements:review");
  const rows = await db
    .select({
      request: postponementRequests,
      affirmative: debates.affirmativeTeamName,
      negative: debates.negativeTeamName,
      roundId: rounds.id,
      roundName: rounds.name,
      institution: institutions.name,
      requestedBy: user.name,
    })
    .from(postponementRequests)
    .innerJoin(debates, eq(debates.id, postponementRequests.debateId))
    .innerJoin(rounds, eq(rounds.id, debates.roundId))
    .innerJoin(institutions, eq(institutions.id, postponementRequests.institutionId))
    .innerJoin(user, eq(user.id, postponementRequests.requestedBy))
    .orderBy(desc(postponementRequests.createdAt));

  const pending = rows.filter((r) => r.request.status === "pending");
  const ordered = [...pending, ...rows.filter((r) => r.request.status !== "pending")];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Postponements"
        description={`${pending.length} awaiting a decision. Approving a request does not change the draw; edit the matchup yourself.`}
      />
      <StaticTable
        ariaLabel="Postponement requests"
        emptyText="No postponement requests"
        columns={["Debate", "Requested by", "Reason", "Decision"].map((title) => ({
          title,
          className: "align-top",
        }))}
        rows={ordered.map((r) => ({
          key: r.request.id,
          cells: [
            <div key="debate">
              <p>
                {r.affirmative ?? "—"} v {r.negative ?? "—"}
              </p>
              <Link
                href={`/admin/rounds/${r.roundId}/matchups`}
                className="text-xs underline underline-offset-2"
              >
                {r.roundName} matchups
              </Link>
            </div>,
            <div key="by">
              <p>{r.requestedBy}</p>
              <p className="text-xs text-muted-foreground">
                {r.institution}, {r.request.createdAt.toLocaleDateString("en-AU")}
              </p>
            </div>,
            <p key="reason" className="max-w-md min-w-48">
              {r.request.reason}
            </p>,
            r.request.status === "pending" ? (
              <PostponementDecision key="decision" id={r.request.id} />
            ) : (
              <div key="decision">
                <StatusTag status={r.request.status} />
                {r.request.decisionNotes ? (
                  <p className="mt-1 text-xs text-muted-foreground">{r.request.decisionNotes}</p>
                ) : null}
              </div>
            ),
          ],
        }))}
      />
    </div>
  );
}
