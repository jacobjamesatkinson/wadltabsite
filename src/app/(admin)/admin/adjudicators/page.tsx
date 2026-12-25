import { db } from "@/db";
import { adjudicatorProfiles, user } from "@/db/schema";
import { PageHeader } from "@/components/page-header";
import { loadPhotoUrls } from "@/lib/adjudicators/photos";
import { AdjudicatorCreateForm } from "./adjudicator-form";
import { AdjudicatorsTable } from "./adjudicators-table";

export default async function AdjudicatorsAdminPage() {
  const [profiles, users, photos] = await Promise.all([
    db.select().from(adjudicatorProfiles),
    db.select({ id: user.id, name: user.name, email: user.email }).from(user),
    loadPhotoUrls(),
  ]);
  const userMap = new Map(users.map((u) => [u.id, u]));

  const rows = profiles
    .map((p) => {
      const u = userMap.get(p.userId);
      return {
        id: p.id,
        name: u?.name ?? "—",
        email: u?.email ?? "—",
        qualifications: p.qualifications || "—",
        active: p.active ? "Yes" : "No",
        rating: p.rating,
        photoUrl: photos.get(p.id) ?? null,
        notes: p.notes,
        rawActive: p.active,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-6">
      <PageHeader title="Adjudicators" actions={<AdjudicatorCreateForm />} />
      <AdjudicatorsTable rows={rows} />
    </div>
  );
}
