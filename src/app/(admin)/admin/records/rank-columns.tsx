"use client";

import { EnvironmentOutlined, TrophyOutlined } from "@ant-design/icons";

const rankText = (rank: number | null) =>
  rank == null ? <span className="text-muted-foreground">—</span> : rank;

export const divisionRankColumn = {
  id: "divisionRank",
  accessorKey: "divisionRank" as const,
  label: "Division ranking",
  width: 72,
  variant: "number" as const,
  enableColumnFilter: false,
  header: (
    <span title="Division ranking" aria-label="Division ranking">
      <TrophyOutlined />
    </span>
  ),
  cell: (row: { divisionRank: number | null }) => rankText(row.divisionRank),
};

export const venueRankColumn = {
  id: "venueRank",
  accessorKey: "venueRank" as const,
  label: "Venue ranking",
  width: 72,
  variant: "number" as const,
  enableColumnFilter: false,
  header: (
    <span title="Venue ranking" aria-label="Venue ranking">
      <EnvironmentOutlined />
    </span>
  ),
  cell: (row: { venueRank: number | null }) => rankText(row.venueRank),
};
