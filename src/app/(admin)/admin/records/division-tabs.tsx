import { LinkTabs } from "@/components/link-tabs";

export function RecordsDivisionTabs({
  basePath,
  tabs,
  currentId,
}: {
  basePath: string;
  tabs: { id: string; name: string }[];
  currentId: string;
}) {
  if (tabs.length === 0) return null;
  return (
    <LinkTabs
      ariaLabel="Division"
      activeHref={`${basePath}/${currentId}`}
      items={tabs.map((tab) => ({
        href: `${basePath}/${tab.id}`,
        label: tab.name,
      }))}
    />
  );
}
