import { LinkButton } from "@/components/link-button";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { speakers } from "@/db/schema";
import { SpeakersManager } from "@/app/(admin)/admin/teams/[id]/speakers-manager";
import { loadSpeakerRecords } from "@/lib/speakers/stats";
import { PageCrumb } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/page-header";
import { requireAuth } from "@/lib/auth/session";
import { canAccessInstitution } from "@/lib/permissions";
import { formatTeamDisplayName } from "@/lib/teams/display-name";

export default async function CoordinatorTeamSpeakersPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await requireAuth();
  const team = await db.query.teams.findFirst({
    where: (t, { eq: e }) => e(t.id, id),
  });
  if (!team) notFound();
  if (!canAccessInstitution(ctx, team.institutionId)) notFound();

  const institution = team.institutionId
    ? await db.query.institutions.findFirst({
        where: (t, { eq: e }) => e(t.id, team.institutionId!),
      })
    : null;

  const [speakerRows, speakerRecords] = await Promise.all([
    db.select().from(speakers).where(eq(speakers.teamId, id)),
    loadSpeakerRecords(),
  ]);

  return (
    <div className="space-y-6">
      <PageCrumb label={formatTeamDisplayName(team, institution)} />
      <PageHeader
        title={formatTeamDisplayName(team, institution)}
        description="Edit the speaker list for this team"
        actions={<LinkButton href="/coordinator/teams">Back to teams</LinkButton>}
      />
      <section className="space-y-3">
        <h2 className="text-base font-semibold">Speakers</h2>
        <SpeakersManager
          teamId={team.id}
          linkDebates={false}
          speakers={speakerRows
            .map((speaker) => {
              const record = speakerRecords.find((row) => row.id === speaker.id);
              return {
                id: speaker.id,
                name: speaker.name,
                speeches: record?.speeches ?? 0,
                average: record?.average ?? null,
                deviation: record?.deviation ?? null,
                divisionRank: record?.divisionRank ?? null,
                divisionRankOf: record?.divisionRankOf ?? null,
                rounds: record?.rounds ?? [],
              };
            })
            .sort((a, b) => a.name.localeCompare(b.name))}
        />
      </section>
    </div>
  );
}
