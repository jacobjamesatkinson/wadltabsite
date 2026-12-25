"use client";

import { Tabs } from "antd";

/** Sections under the debates. Panels arrive already rendered from the server. */
export function TeamTabs({
  speakersCount,
  speakers,
  privateUrl,
  conflicts,
  postponements,
}: {
  speakersCount: number;
  speakers: React.ReactNode;
  privateUrl: React.ReactNode;
  conflicts: React.ReactNode;
  postponements: React.ReactNode;
}) {
  return (
    <Tabs
      items={[
        { key: "speakers", label: `Speakers (${speakersCount})`, children: speakers },
        { key: "private-url", label: "Private URL", children: privateUrl },
        { key: "conflicts", label: "Conflicts", children: conflicts },
        { key: "postponements", label: "Postponements", children: postponements },
      ]}
    />
  );
}
