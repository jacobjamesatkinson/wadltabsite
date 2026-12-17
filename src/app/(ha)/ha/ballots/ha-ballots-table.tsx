"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { CheckOutlined, ClockCircleOutlined, MinusOutlined } from "@ant-design/icons";
import { BallotReviewActions } from "@/app/(admin)/admin/results/ballot-review-actions";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableAdvancedToolbar } from "@/components/data-table/data-table-advanced-toolbar";
import { DivisionChip } from "@/components/division-chip";
import { useDataTable } from "@/hooks/use-data-table";
import type { DataTableFeatures } from "@/lib/data-table-features";
import { cn } from "@/lib/utils";

export type HaBallotRow = {
  id: string;
  roundId: string;
  status: "none" | "unconfirmed" | "confirmed";
  version: number | null;
  venue: string;
  timeslot: string;
  room: string;
  division: string;
  divisionSort: number;
  divisionChipColor: string | null;
  institutions: string;
  affirmative: string;
  negative: string;
  incomplete: boolean;
  score: string;
  enteredBy: string;
  ballotId: string | null;
};

const STATUS_LABEL: Record<HaBallotRow["status"], string> = {
  none: "No ballot",
  unconfirmed: "Unconfirmed",
  confirmed: "Confirmed",
};

function uniqueOptions(values: string[]) {
  return [...new Set(values.filter((v) => v && v !== "—"))]
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((value) => ({ label: value, value }));
}

export function HaBallotsTable({ data }: { data: HaBallotRow[] }) {
  const venueOptions = React.useMemo(() => uniqueOptions(data.map((r) => r.venue)), [data]);
  const timeslotOptions = React.useMemo(() => uniqueOptions(data.map((r) => r.timeslot)), [data]);
  const divisionOptions = React.useMemo(() => {
    const byName = new Map<string, number>();
    for (const r of data) {
      if (!r.division || r.division === "—") continue;
      const prev = byName.get(r.division);
      if (prev == null || r.divisionSort < prev) {
        byName.set(r.division, r.divisionSort);
      }
    }
    return [...byName.entries()]
      .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
      .map(([value]) => ({ label: value, value }));
  }, [data]);
  const institutionOptions = React.useMemo(
    () =>
      uniqueOptions(
        data.flatMap((r) =>
          r.institutions
            .split(", ")
            .map((s) => s.trim())
            .filter(Boolean)
        )
      ),
    [data]
  );

  const columns = React.useMemo<ColumnDef<DataTableFeatures, HaBallotRow>[]>(
    () => [
      {
        id: "status",
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
          const s = row.original.status;
          return (
            <span className="inline-flex items-center gap-1.5 text-xs">
              {s === "confirmed" ? (
                <CheckOutlined className="text-emerald-600" />
              ) : s === "unconfirmed" ? (
                <ClockCircleOutlined className="text-amber-600" />
              ) : (
                <MinusOutlined className="text-muted-foreground" />
              )}
              <span className={cn(s === "none" && "text-muted-foreground")}>{STATUS_LABEL[s]}</span>
              {row.original.version ? (
                <span className="text-muted-foreground">v{row.original.version}</span>
              ) : null}
            </span>
          );
        },
        meta: {
          label: "Status",
          variant: "select",
          options: [
            { label: "No ballot", value: "none" },
            { label: "Unconfirmed", value: "unconfirmed" },
            { label: "Confirmed", value: "confirmed" },
          ],
        },
        enableColumnFilter: true,
      },
      {
        id: "institution",
        accessorKey: "institutions",
        header: "Institution",
        filterFn: (row, _id, filterValue) => {
          const selected = Array.isArray(filterValue)
            ? filterValue.map(String)
            : filterValue
              ? [String(filterValue)]
              : [];
          if (!selected.length) return true;
          const names = row.original.institutions.split(", ").map((s) => s.trim());
          return names.some((n) => selected.includes(n));
        },
        meta: {
          label: "Institution",
          variant: "multiSelect",
          options: institutionOptions,
        },
        enableColumnFilter: true,
      },
      {
        id: "venue",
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
        id: "timeslot",
        accessorKey: "timeslot",
        header: "Timeslot",
        meta: {
          label: "Timeslot",
          variant: "multiSelect",
          options: timeslotOptions,
        },
        enableColumnFilter: true,
      },
      {
        id: "division",
        accessorKey: "division",
        header: "Division",
        cell: ({ row }) => (
          <DivisionChip name={row.original.division} color={row.original.divisionChipColor} />
        ),
        sortFn: (a: { original: HaBallotRow }, b: { original: HaBallotRow }) =>
          a.original.divisionSort - b.original.divisionSort ||
          a.original.division.localeCompare(b.original.division),
        meta: {
          label: "Division",
          variant: "multiSelect",
          options: divisionOptions,
        },
        enableColumnFilter: true,
      },
      {
        id: "room",
        accessorKey: "room",
        header: "Room",
        meta: { label: "Room", variant: "text" },
        enableColumnFilter: true,
      },
      {
        id: "affirmative",
        accessorKey: "affirmative",
        header: "Aff",
        filterFn: (row, _id, filterValue) => {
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
          label: "Team",
          variant: "text",
          placeholder: "Search teams…",
        },
        enableColumnFilter: true,
      },
      {
        id: "negative",
        accessorKey: "negative",
        header: "Neg",
        meta: { label: "Neg", variant: "text" },
        enableColumnFilter: false,
      },
      {
        id: "score",
        accessorKey: "score",
        header: "Result",
        cell: ({ row }) => <span className="tabular-nums">{row.original.score}</span>,
        enableColumnFilter: false,
      },
      {
        id: "enteredBy",
        accessorKey: "enteredBy",
        header: "Entered by",
        meta: { label: "Entered by", variant: "text" },
        enableColumnFilter: true,
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) =>
          row.original.incomplete ? (
            <span className="text-xs text-destructive">Fix matchup</span>
          ) : (
            <BallotReviewActions
              debateId={row.original.id}
              roundId={row.original.roundId}
              ballotId={row.original.ballotId}
              status={row.original.status}
              editHref={`/adjudicator/ballots/${row.original.id}`}
            />
          ),
        enableSorting: false,
        enableColumnFilter: false,
      },
    ],
    [venueOptions, timeslotOptions, divisionOptions, institutionOptions]
  );

  const { table } = useDataTable({
    mode: "client",
    data,
    columns,
    getRowId: (row) => row.id,
    queryKeys: {
      page: "ha-ballots-page",
      perPage: "ha-ballots-perPage",
      sort: "ha-ballots-sort",
      joinOperator: "ha-ballots-join",
    },
    initialState: {
      sorting: [{ id: "status", desc: false }],
      pagination: { pageIndex: 0, pageSize: Number.MAX_SAFE_INTEGER },
    },
  });

  return (
    <DataTable table={table} aria-label="Ballots" pagination={false}>
      <DataTableAdvancedToolbar table={table} />
    </DataTable>
  );
}
