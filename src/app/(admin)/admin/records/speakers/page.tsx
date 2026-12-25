import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { EmptyNote } from "@/components/empty-note";
import { ensureSiteCompetition } from "@/lib/competition";
import { loadRecordDivisions } from "../load-divisions";

export default async function SpeakerRecordsIndexPage() {
  const competition = await ensureSiteCompetition();
  const divisionRows = await loadRecordDivisions(competition.id);
  const first = divisionRows[0];
  if (first) redirect(`/admin/records/speakers/${first.id}`);

  return (
    <div className="space-y-4">
      <PageHeader title="Speakers" />
      <EmptyNote>No divisions yet</EmptyNote>
    </div>
  );
}
