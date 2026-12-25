import { Card, Descriptions } from "@/components/antd";
import { PageHeader } from "@/components/page-header";
import { PhotoField } from "@/components/photo-field";
import { loadPhotoUrls } from "@/lib/adjudicators/photos";
import { requireAuth } from "@/lib/auth/session";
import { db } from "@/db";

export default async function AdjudicatorProfilePage() {
  const ctx = await requireAuth();
  const profile = await db.query.adjudicatorProfiles.findFirst({
    where: (t, { eq: e }) => e(t.userId, ctx.userId),
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Profile" />
      <Card className="max-w-2xl">
        <Descriptions
          column={1}
          items={[
            ...(profile
              ? [
                  {
                    key: "photo",
                    label: "Photo",
                    children: (
                      <PhotoField
                        adjudicatorId={profile.id}
                        name={ctx.name}
                        photoUrl={(await loadPhotoUrls()).get(profile.id) ?? null}
                      />
                    ),
                  },
                ]
              : []),
            { key: "name", label: "Name", children: ctx.name },
            { key: "email", label: "Email", children: ctx.email },
            {
              key: "qualifications",
              label: "Qualifications",
              children: profile?.qualifications ?? "—",
            },
          ]}
        />
      </Card>
    </div>
  );
}
