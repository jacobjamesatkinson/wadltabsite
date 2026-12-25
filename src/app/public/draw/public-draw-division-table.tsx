"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar";
import { ByeComment } from "@/components/bye-comment";
import { TeamWithLogo } from "@/components/team-with-logo";
import { useDataTable } from "@/hooks/use-data-table";
import type { DataTableFeatures } from "@/lib/data-table-features";
import type { PublicDrawRow } from "./types";

function uniqueOptions(values: string[]) {
  return [...new Set(values.filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }))
    .map((value) => ({ label: value, value }));
}

export function PublicDrawDivisionTable({
  rows,
  ariaLabel,
  idPrefix,
}: {
  rows: PublicDrawRow[];
  ariaLabel: string;
  idPrefix: string;
}) {
  const venueOptions = React.useMemo(() => uniqueOptions(rows.map((r) => r.venue)), [rows]);
  const dateOptions = React.useMemo(
    () =>
      [...new Map(rows.map((r) => [r.date, r.dateSort])).entries()]
        .sort((a, b) => (a[1] || "9999").localeCompare(b[1] || "9999"))
        .map(([date]) => ({ label: date, value: date })),
    [rows]
  );
  const timeslotOptions = React.useMemo(() => uniqueOptions(rows.map((r) => r.timeslot)), [rows]);

  const hasLogos = rows.some((r) => r.affirmativeLogo || r.negativeLogo);

  const columns = React.useMemo<ColumnDef<DataTableFeatures, PublicDrawRow>[]>(
    () => [
      {
        id: `${idPrefix}-venue`,
        accessorKey: "venue",
        header: "Venue",
        meta: {
          label: "Venue",
          variant: "multiSelect",
          options: venueOptions,
        },
        enableColumnFilter: true,
      },
      {
        id: `${idPrefix}-date`,
        accessorKey: "date",
        header: "Date",
        sortFn: (a: { original: PublicDrawRow }, b: { original: PublicDrawRow }) =>
          (a.original.dateSort || "9999-99-99").localeCompare(
            b.original.dateSort || "9999-99-99"
          ) || a.original.date.localeCompare(b.original.date),
        meta: {
          label: "Date",
          variant: "multiSelect",
          options: dateOptions,
        },
        enableColumnFilter: true,
      },
      {
        id: `${idPrefix}-timeslot`,
        accessorKey: "timeslot",
        header: "Timeslot",
        sortFn: (a: { original: PublicDrawRow }, b: { original: PublicDrawRow }) =>
          a.original.timeslotSort - b.original.timeslotSort ||
          a.original.timeslot.localeCompare(b.original.timeslot),
        meta: {
          label: "Timeslot",
          variant: "multiSelect",
          options: timeslotOptions,
        },
        enableColumnFilter: true,
      },
      {
        id: `${idPrefix}-room`,
        accessorKey: "room",
        header: "Room",
        meta: { label: "Room", variant: "text" },
        enableColumnFilter: false,
      },
      {
        id: `${idPrefix}-affirmative`,
        accessorKey: "affirmative",
        header: "Affirmative",
        cell: ({ row }) => (
          <TeamWithLogo logo={row.original.affirmativeLogo} reserve={hasLogos}>
            {row.original.affirmative}
          </TeamWithLogo>
        ),
        filterFn: (row, _columnId, filterValue) => {
          const q = String(filterValue ?? "")
            .trim()
            .toLowerCase();
          if (!q) return true;
          return (
            row.original.affirmative.toLowerCase().includes(q) ||
            row.original.negative.toLowerCase().includes(q)
          );
        },
        meta: {
          label: "Affirmative",
          variant: "text",
          placeholder: "Search teams…",
        },
        enableColumnFilter: true,
      },
      {
        id: `${idPrefix}-negative`,
        accessorKey: "negative",
        header: "Negative",
        cell: ({ row }) => (
          <TeamWithLogo logo={row.original.negativeLogo} reserve={hasLogos}>
            {row.original.negative}
          </TeamWithLogo>
        ),
        meta: { label: "Negative", variant: "text" },
        enableColumnFilter: false,
      },
      {
        id: `${idPrefix}-comments`,
        accessorKey: "comments",
        header: "Comments",
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {row.original.bye ? (
              <ByeComment team={row.original.affirmative} round={row.original.roundName} />
            ) : (
              row.original.comments
            )}
          </span>
        ),
        meta: { label: "Comments", variant: "text" },
        enableColumnFilter: false,
      },
    ],
    [idPrefix, venueOptions, dateOptions, timeslotOptions, hasLogos]
  );

  const { table } = useDataTable({
    mode: "client",
    data: rows,
    columns,
    getRowId: (row) => row.id,
    queryKeys: {
      page: `${idPrefix}-page`,
      perPage: `${idPrefix}-perPage`,
      sort: `${idPrefix}-sort`,
      joinOperator: `${idPrefix}-join`,
    },
    initialState: {
      sorting: [{ id: `${idPrefix}-timeslot`, desc: false }],
      // Effectively unlimited — show the full draw without paging
      pagination: { pageIndex: 0, pageSize: Number.MAX_SAFE_INTEGER },
    },
  });

  return (
    <DataTable table={table} aria-label={ariaLabel} pagination={false}>
      <DataTableToolbar table={table} />
    </DataTable>
  );
}
