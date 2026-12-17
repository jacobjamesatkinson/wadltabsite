import { Card } from "@/components/antd";
import { db } from "@/db";
import { PageHeader } from "@/components/page-header";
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
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((i) => (
          <Card key={i.id} size="small" title={i.name}>
            {i.shortName}
          </Card>
        ))}
      </div>
    </div>
  );
}
