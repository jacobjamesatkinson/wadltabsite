import { db } from "@/db";
import { PageHeader } from "@/components/page-header";
import { StaticTable } from "@/components/static-table";
import { requireAuth } from "@/lib/auth/session";
import { institutionIdsFor } from "@/lib/permissions";

export default async function CoordinatorInstitutionsPage() {
  const ctx = await requireAuth();
  const ids = institutionIdsFor(ctx);
  const rows =
    ids.length > 0
      ? await db.query.institutions.findMany({
          where: (t, { inArray }) => inArray(t.id, ids),
        })
      : [];

  return (
    <div className="space-y-6">
      <PageHeader title="My institutions" />
      <StaticTable
        ariaLabel="My institutions"
        emptyText="No institutions are assigned to you."
        columns={[{ title: "Name" }, { title: "Short name" }]}
        rows={rows.map((i) => ({ key: i.id, cells: [i.name, i.shortName] }))}
      />
    </div>
  );
}
