import { PageHeader } from "@/components/page-header";
import { PageCrumb } from "@/components/layout/breadcrumbs";
import { SettingsTabs } from "../settings-tabs";
import { ImporterForm } from "./importer-form";

export default function ImporterSettingsPage() {
  return (
    <div className="space-y-6">
      <PageCrumb label="Importer" />
      <PageHeader
        title="Importer"
        description="Paste CSV to bulk-create institutions, teams, venues, rooms, or adjudicators"
      />
      <SettingsTabs current="/admin/settings/importer" />
      <ImporterForm />
    </div>
  );
}
