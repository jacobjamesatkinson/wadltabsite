import { asc } from "drizzle-orm";
import { db } from "@/db";
import { institutions } from "@/db/schema";
import { loadLogoUrls } from "@/lib/institution-logos";
import { PageHeader } from "@/components/page-header";
import { PageCrumb } from "@/components/layout/breadcrumbs";
import { SettingsTabs } from "../settings-tabs";
import { ImporterForm } from "./importer-form";

export default async function ImporterSettingsPage() {
  const [institutionRows, logos] = await Promise.all([
    db
      .select({ id: institutions.id, name: institutions.name, shortName: institutions.shortName })
      .from(institutions)
      .orderBy(asc(institutions.name)),
    loadLogoUrls(),
  ]);
  return (
    <div className="space-y-6">
      <PageCrumb label="Importer" />
      <PageHeader
        title="Importer"
        description="Paste CSV to bulk-create institutions, teams, venues, rooms, or adjudicators, or upload institution logos in bulk"
      />
      <SettingsTabs current="/admin/settings/importer" />
      <ImporterForm
        institutions={institutionRows.map((i) => ({ ...i, logo: logos.get(i.id) ?? null }))}
      />
    </div>
  );
}
