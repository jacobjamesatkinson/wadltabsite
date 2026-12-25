import { LinkTabs } from "@/components/link-tabs";
import { SETTINGS_TABS } from "@/components/nav/nav-config";

export function SettingsTabs({ current }: { current: (typeof SETTINGS_TABS)[number]["href"] }) {
  return <LinkTabs ariaLabel="Settings" activeHref={current} items={SETTINGS_TABS} />;
}
