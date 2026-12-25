"use client";

import Link from "next/link";
import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableAdvancedToolbar } from "@/components/data-table/data-table-advanced-toolbar";
import { useDataTable } from "@/hooks/use-data-table";
import type { DataTableFeatures } from "@/lib/data-table-features";
import { BallotReviewActions } from "@/app/(admin)/admin/results/ballot-review-actions";
import { ByeChip } from "@/components/bye-chip";
import { ByeComment } from "@/components/bye-comment";
import { StatusTag } from "@/components/status-tag";
import { cn } from "@/lib/utils";

export type ResultsRow = {
  id: string;
  roundId: string;
  roundName: string;
  status: "none" | "unconfirmed" | "confirmed" | "bye";
  version: number | null;
  versions: number;
  enteredBy: string;
  enteredAt: string;
  confirmedBy: string | null;
  venue: string;
  timeslot: string;
  room: string;
  affirmative: string;
  negative: string;
  incomplete: boolean;
  winnerSide: "aff" | "neg" | "none";
  adjudicators: string;
  score: string;
  ballotId: string | null;
};

export function ResultsDataTable({ data }: { data: ResultsRow[] }) {
  const columns = React.useMemo<ColumnDef<DataTableFeatures, ResultsRow>[]>(
    () => [
      {
        id: "status",
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
          const s = row.original.status;
          return (
            <span className="inline-flex items-center gap-1.5 text-xs">
              <StatusTag status={s} label={s === "none" ? "No ballot" : undefined} />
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
            { label: "Bye", value: "bye" },
          ],
        },
        enableColumnFilter: true,
      },
      {
        id: "venue",
        accessorKey: "venue",
        header: "Venue",
        cell: ({ row }) => (
          <div className="text-sm">
            {row.original.venue}
            <div className="text-xs text-muted-foreground">{row.original.timeslot}</div>
          </div>
        ),
        meta: { label: "Venue", variant: "text" },
        enableColumnFilter: true,
      },
      {
        id: "room",
        accessorKey: "room",
        header: "Room",
        cell: ({ row }) =>
          row.original.status === "bye" ? (
            row.original.room
          ) : (
            <Link
              href={`/admin/debates/${row.original.id}`}
              aria-label={`Debate in room ${row.original.room}, ${row.original.timeslot}`}
            >
              {row.original.room}
            </Link>
          ),
        meta: { label: "Room", variant: "text" },
        enableColumnFilter: true,
      },
      {
        id: "affirmative",
        accessorKey: "affirmative",
        header: "Aff",
        cell: ({ row }) => (
          <span
            className={cn(
              "text-sm",
              row.original.incomplete && "text-destructive",
              row.original.winnerSide === "aff" && "font-bold",
              row.original.winnerSide === "neg" && "text-muted-foreground"
            )}
          >
            {row.original.affirmative}
          </span>
        ),
        meta: { label: "Aff", variant: "text" },
        enableColumnFilter: true,
      },
      {
        id: "negative",
        accessorKey: "negative",
        header: "Neg",
        cell: ({ row }) => (
          <span
            className={cn(
              "text-sm",
              row.original.incomplete && "text-destructive",
              row.original.winnerSide === "neg" && "font-bold",
              row.original.winnerSide === "aff" && "text-muted-foreground"
            )}
          >
            {row.original.status === "bye" ? <ByeChip /> : row.original.negative}
          </span>
        ),
        meta: { label: "Neg", variant: "text" },
        enableColumnFilter: true,
      },
      {
        id: "score",
        accessorKey: "score",
        header: "Result",
        cell: ({ row }) =>
          row.original.status === "bye" ? (
            <ByeComment team={row.original.affirmative} round={row.original.roundName} />
          ) : (
            <span className="tabular-nums">{row.original.score}</span>
          ),
        meta: { label: "Result", variant: "text" },
        enableColumnFilter: false,
      },
      {
        id: "adjudicators",
        accessorKey: "adjudicators",
        header: "Adjudicator",
        meta: { label: "Adjudicator", variant: "text" },
        enableColumnFilter: true,
      },
      {
        id: "enteredBy",
        accessorKey: "enteredBy",
        header: "Entered by",
        cell: ({ row }) =>
          row.original.enteredBy === "—" ? (
            <span className="text-xs text-muted-foreground">—</span>
          ) : (
            <div className="text-xs">
              <div>{row.original.enteredBy}</div>
              <div className="text-muted-foreground">
                {row.original.enteredAt}
                {row.original.confirmedBy ? `, confirmed by ${row.original.confirmedBy}` : ""}
              </div>
            </div>
          ),
        meta: { label: "Entered by", variant: "text" },
        enableColumnFilter: true,
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) =>
          row.original.status === "bye" ? (
            <span className="text-xs text-muted-foreground">No ballot needed</span>
          ) : row.original.incomplete ? (
            <span className="text-xs text-destructive">Fix matchup</span>
          ) : (
            <BallotReviewActions
              debateId={row.original.id}
              roundId={row.original.roundId}
              ballotId={row.original.ballotId}
              status={row.original.status}
            />
          ),
        enableSorting: false,
        enableColumnFilter: false,
      },
    ],
    []
  );

  const { table } = useDataTable({
    mode: "client",
    data,
    columns,
    getRowId: (row) => row.id,
  });

  return (
    <DataTable table={table} aria-label="Round results">
      <DataTableAdvancedToolbar table={table} />
    </DataTable>
  );
}
