"use client";

import Link from "next/link";
import { Card, Menu } from "antd";

/** Side list of rounds. Links when `hrefFor` is given, otherwise calls `onSelect`. */
export function RoundNav({
  label,
  rounds,
  activeRoundId,
  emptyText,
  links,
  onSelect,
}: {
  label: string;
  rounds: { id: string; name: string }[];
  activeRoundId: string | null;
  emptyText: string;
  /** Round id to href. */
  links?: Record<string, string>;
  onSelect?: (roundId: string) => void;
}) {
  return (
    <nav aria-label={label}>
      <Card size="small" title={label} styles={{ body: { padding: 4 } }}>
        {rounds.length === 0 ? (
          <p className="px-3 py-2 text-sm text-muted-foreground">{emptyText}</p>
        ) : (
          <Menu
            className="border-e-0!"
            selectedKeys={activeRoundId ? [activeRoundId] : []}
            items={rounds.map((round) => ({
              key: round.id,
              label: links ? <Link href={links[round.id]!}>{round.name}</Link> : round.name,
            }))}
            onClick={({ key }) => onSelect?.(key)}
          />
        )}
      </Card>
    </nav>
  );
}
