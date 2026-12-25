import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { ensureSiteCompetition } from "@/lib/competition";
import { loadSpeakerRecords } from "@/lib/speakers/stats";
import { RecordsDivisionTabs } from "../../division-tabs";
import {
  loadRecordDivisions,
  recordDivisionTabs,
  UNASSIGNED_DIVISION,
} from "../../load-divisions";
import { SpeakersRecordsTable } from "../../speakers-records-table";

export default async function SpeakerRecordsPage({
  params,
}: {
  params: Promise<{ divisionId: string }>;
}) {
  const { divisionId } = await params;
  const competition = await ensureSiteCompetition();
  const [records, divisionRows] = await Promise.all([
    loadSpeakerRecords(),
    loadRecordDivisions(competition.id),
  ]);

  const tabs = recordDivisionTabs(
    divisionRows,
    records.some((speaker) => !speaker.divisionId)
  );
  if (!tabs.some((tab) => tab.id === divisionId)) notFound();

  const rows = records
    .filter((speaker) =>
      divisionId === UNASSIGNED_DIVISION ? !speaker.divisionId : speaker.divisionId === divisionId
    )
    .map((speaker) => ({
      id: speaker.id,
      name: speaker.name,
      teamId: speaker.teamId,
      teamName: speaker.teamName,
      institution: speaker.institution,
      venue: speaker.venue,
      divisionRank: speaker.divisionRank,
      venueRank: speaker.venueRank,
    }))
    .sort(
      (a, b) =>
        (a.divisionRank ?? 9999) - (b.divisionRank ?? 9999) || a.name.localeCompare(b.name)
    );

  return (
    <div className="space-y-4">
      <PageHeader title="Speakers" />
      <RecordsDivisionTabs
        basePath="/admin/records/speakers"
        tabs={tabs}
        currentId={divisionId}
      />
      <SpeakersRecordsTable rows={rows} />
    </div>
  );
}
