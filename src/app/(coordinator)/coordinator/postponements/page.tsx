import { StatusTag } from "@/components/status-tag";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { debates, postponementRequests, teams } from "@/db/schema";
import { PageHeader } from "@/components/page-header";
import { StaticTable } from "@/components/static-table";
import { requireAuth } from "@/lib/auth/session";
import { institutionIdsFor } from "@/lib/permissions";
import { PostponementForm } from "./postponement-form";

export default async function PostponementsPage() {
  const ctx = await requireAuth();
  const ids = institutionIdsFor(ctx);
  const requests =
    ids.length > 0
      ? await db
          .select()
          .from(postponementRequests)
          .where(inArray(postponementRequests.institutionId, ids))
      : [];

  const requestedDebates = requests.length
    ? await db
        .select()
        .from(debates)
        .where(
          inArray(
            debates.id,
            requests.map((r) => r.debateId)
          )
        )
    : [];
  const debateLabel = new Map(
    requestedDebates.map((d) => [
      d.id,
      `${d.affirmativeTeamName ?? "—"} v ${d.negativeTeamName ?? "—"}`,
    ])
  );

  const teamRows =
    ids.length > 0 ? await db.select().from(teams).where(inArray(teams.institutionId, ids)) : [];
  const teamIds = teamRows.map((t) => t.id);
  const published = await db.query.rounds.findMany({
    where: (t, { eq }) => eq(t.drawStatus, "published"),
  });
  const publishedIds = published.map((r) => r.id);
  const eligibleDebates =
    teamIds.length && publishedIds.length
      ? await db.select().from(debates).where(inArray(debates.roundId, publishedIds))
      : [];
  const myDebates = eligibleDebates.filter(
    (d) =>
      (d.affirmativeTeamId && teamIds.includes(d.affirmativeTeamId)) ||
      (d.negativeTeamId && teamIds.includes(d.negativeTeamId))
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Postponement requests"
        description="An admin reviews each request. The draw does not change until they edit it."
      />
      <PostponementForm
        debates={myDebates.map((d) => ({
          id: d.id,
          label: `${d.affirmativeTeamName} vs ${d.negativeTeamName}`,
        }))}
      />
      <StaticTable
        ariaLabel="Postponement requests"
        emptyText="No requests yet"
        columns={[{ title: "Debate" }, { title: "Reason" }, { title: "Status" }]}
        rows={requests.map((r) => ({
          key: r.id,
          cells: [
            debateLabel.get(r.debateId) ?? "—",
            r.reason,
            <div key="status">
              <StatusTag key="status" status={r.status} />
              {r.decisionNotes ? (
                <p className="mt-1 text-xs text-muted-foreground">{r.decisionNotes}</p>
              ) : null}
            </div>,
          ],
        }))}
      />
    </div>
  );
}
