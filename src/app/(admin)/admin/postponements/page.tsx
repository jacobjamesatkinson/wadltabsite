import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  debates,
  institutions,
  postponementRequests,
  rounds,
  user,
} from "@/db/schema";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Debate</TableHead>
              <TableHead>Requested by</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Decision</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ordered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-muted-foreground">
                  No postponement requests
                </TableCell>
              </TableRow>
            ) : (
              ordered.map((r) => (
                <TableRow key={r.request.id}>
                  <TableCell className="align-top">
                    <p>
                      {r.affirmative ?? "—"} v {r.negative ?? "—"}
                    </p>
                    <Link
                      href={`/admin/rounds/${r.roundId}/matchups`}
                      className="text-xs underline underline-offset-2"
                    >
                      {r.roundName} matchups
                    </Link>
                  </TableCell>
                  <TableCell className="align-top">
                    <p>{r.requestedBy}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.institution} · {r.request.createdAt.toLocaleDateString("en-AU")}
                    </p>
                  </TableCell>
                  <TableCell className="max-w-md align-top whitespace-normal">
                    {r.request.reason}
                  </TableCell>
                  <TableCell className="align-top whitespace-normal">
                    {r.request.status === "pending" ? (
                      <PostponementDecision id={r.request.id} />
                    ) : (
                      <>
                        <Badge variant="secondary">{r.request.status}</Badge>
                        {r.request.decisionNotes ? (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {r.request.decisionNotes}
                          </p>
                        ) : null}
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
