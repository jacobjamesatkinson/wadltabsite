"use client";

import * as React from "react";
import { ArrowDownOutlined, ArrowUpOutlined } from "@ant-design/icons";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar";
import { Button, Tooltip } from "antd";
import { useDataTable } from "@/hooks/use-data-table";
import type { DataTableFeatures } from "@/lib/data-table-features";
import { DivisionChip } from "@/components/division-chip";

export type RoundResultCell = {
  outcome: "won" | "lost";
  opponent: string;
} | null;

export type CoordinatorResultsRow = {
  id: string;
  name: string;
  institution: string;
  division: string;
  divisionSort: number;
  divisionChipColor: string | null;
  record: string;
  results: Record<string, RoundResultCell>;
};

export type ResultsRoundColumn = {
  id: string;
  name: string;
  number: number;
};

function ResultMark({ cell }: { cell: RoundResultCell }) {
  if (!cell) {
    return <span className="text-muted-foreground">—</span>;
  }
  const won = cell.outcome === "won";
  const label = `${won ? "Won" : "Lost"} against ${cell.opponent}`;
  return (
    <Tooltip title={label}>
      <Button
        type="text"
        size="small"
        aria-label={label}
        icon={
          won ? (
            <ArrowUpOutlined className="text-success!" />
          ) : (
            <ArrowDownOutlined className="text-destructive!" />
          )
        }
      />
    </Tooltip>
  );
}

export function CoordinatorResultsTable({
  rows,
  rounds,
}: {
  rows: CoordinatorResultsRow[];
  rounds: ResultsRoundColumn[];
}) {
  const institutionOptions = React.useMemo(
    () =>
      [...new Set(rows.map((r) => r.institution))]
        .filter((v) => v && v !== "—")
        .sort()
        .map((value) => ({ label: value, value })),
    [rows]
  );
  const divisionOptions = React.useMemo(() => {
    const byName = new Map<string, number>();
    for (const r of rows) {
      if (!r.division || r.division === "—") continue;
      const prev = byName.get(r.division);
      if (prev == null || r.divisionSort < prev) {
        byName.set(r.division, r.divisionSort);
      }
    }
    return [...byName.entries()]
      .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
      .map(([value]) => ({ label: value, value }));
  }, [rows]);

  const columns = React.useMemo<ColumnDef<DataTableFeatures, CoordinatorResultsRow>[]>(
    () => [
      {
        id: "name",
        accessorKey: "name",
        header: "Team",
        meta: { label: "Team", variant: "text", placeholder: "Search teams…" },
        enableColumnFilter: true,
      },
      {
        id: "institution",
        accessorKey: "institution",
        header: "Institution",
        meta: {
          label: "Institution",
          variant: "multiSelect",
          options: institutionOptions,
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
        sortFn: (a: { original: CoordinatorResultsRow }, b: { original: CoordinatorResultsRow }) =>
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
        id: "record",
        accessorKey: "record",
        header: "W–L",
        meta: { label: "W–L", variant: "text" },
        enableColumnFilter: false,
      },
      ...rounds.map((round): ColumnDef<DataTableFeatures, CoordinatorResultsRow> => ({
        id: round.id,
        accessorFn: (row) => row.results[round.id]?.outcome ?? "",
        header: round.name,
        cell: ({ row }) => <ResultMark cell={row.original.results[round.id] ?? null} />,
        meta: {
          label: round.name,
          variant: "select",
          options: [
            { label: "Won", value: "won" },
            { label: "Lost", value: "lost" },
          ],
        },
        enableColumnFilter: true,
        enableSorting: false,
      })),
    ],
    [rounds, institutionOptions, divisionOptions]
  );

  const { table } = useDataTable({
    mode: "client",
    data: rows,
    columns,
    getRowId: (row) => row.id,
    queryKeys: {
      page: "coord-results-page",
      perPage: "coord-results-perPage",
      sort: "coord-results-sort",
      joinOperator: "coord-results-join",
    },
    initialState: {
      sorting: [{ id: "name", desc: false }],
      pagination: { pageIndex: 0, pageSize: Number.MAX_SAFE_INTEGER },
    },
  });

  return (
    <DataTable table={table} aria-label="Institution results" pagination={false}>
      <DataTableToolbar table={table} />
    </DataTable>
  );
}
