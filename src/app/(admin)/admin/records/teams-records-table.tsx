"use client";

import Link from "next/link";
import { EntityDataTable } from "@/components/data-table/entity-data-table";
import { divisionRankColumn, venueRankColumn } from "./rank-columns";

export type TeamRecordRow = {
  id: string;
  name: string;
  institution: string;
  venue: string;
  divisionRank: number | null;
  venueRank: number | null;
};

const rankCompare = (a: number | null, b: number | null) => (a ?? 9999) - (b ?? 9999);

export function TeamsRecordsTable({ rows }: { rows: TeamRecordRow[] }) {
  return (
    <EntityDataTable
      data={rows}
      ariaLabel="Team records"
      toolbar="inline"
      initialSorting={[{ id: "divisionRank", desc: false }]}
      initialColumnVisibility={{ institution: false }}
      columns={[
        {
          ...divisionRankColumn,
          compare: (a, b) => rankCompare(a.divisionRank, b.divisionRank),
        },
        {
          ...venueRankColumn,
          compare: (a, b) => rankCompare(a.venueRank, b.venueRank),
        },
        {
          id: "name",
          accessorKey: "name",
          label: "Name",
          placeholder: "Search teams…",
          cell: (row) => <Link href={`/admin/teams/${row.id}`}>{row.name}</Link>,
        },
        {
          id: "institution",
          accessorKey: "institution",
          label: "Institution",
          variant: "multiSelect",
        },
        {
          id: "venue",
          accessorKey: "venue",
          label: "Venue",
          variant: "multiSelect",
        },
      ]}
    />
  );
}
