"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar";
import { ByeChip } from "@/components/bye-chip";
import { ByeComment } from "@/components/bye-comment";
import { TeamWithLogo } from "@/components/team-with-logo";
import { useDataTable } from "@/hooks/use-data-table";
import type { DataTableFeatures } from "@/lib/data-table-features";
import type { DivisionSortKey } from "@/lib/draw-prefs";
import { matchesTeamSearch } from "@/lib/teams/display-name";
import { DRAW_SIDE_COLUMN_WIDTH } from "./side-column";
import type { PublicDrawRow } from "./types";

function uniqueOptions(values: string[]) {
  return [...new Set(values.filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }))
    .map((value) => ({ label: value, value }));
}

function selected(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : [];
}

export type DivisionTableState = {
  venues: string[];
  dates: string[];
  timeslots: string[];
  institutions: string[];
  search: string;
  sorting: Array<{ id: DivisionSortKey; desc: boolean }>;
  hidden: string[];
};

const SORTS = new Set<DivisionSortKey>([
  "venue",
  "date",
  "timeslot",
  "room",
  "affirmative",
  "negative",
  "comments",
]);

export function PublicDrawDivisionTable({
  rows,
  ariaLabel,
  state,
  onState,
  hideInstitutionFilter,
}: {
  rows: PublicDrawRow[];
  ariaLabel: string;
  state: DivisionTableState;
  onState: (next: DivisionTableState) => void;
  hideInstitutionFilter?: boolean;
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
  const institutionOptions = React.useMemo(
    () => uniqueOptions(rows.flatMap((r) => r.institutions)),
    [rows]
  );

  const hasLogos = rows.some((r) => r.affirmativeLogo || r.negativeLogo);

  const columns = React.useMemo<ColumnDef<DataTableFeatures, PublicDrawRow>[]>(() => {
    const list: ColumnDef<DataTableFeatures, PublicDrawRow>[] = [
      {
        id: "venue",
        accessorKey: "venue",
        header: "Venue",
        meta: { label: "Venue", variant: "multiSelect", options: venueOptions },
        enableColumnFilter: true,
      },
      {
        id: "date",
        accessorKey: "date",
        header: "Date",
        sortFn: (a: { original: PublicDrawRow }, b: { original: PublicDrawRow }) =>
          (a.original.dateSort || "9999-99-99").localeCompare(b.original.dateSort || "9999-99-99") ||
          a.original.date.localeCompare(b.original.date),
        meta: { label: "Date", variant: "multiSelect", options: dateOptions },
        enableColumnFilter: true,
      },
      {
        id: "timeslot",
        accessorKey: "timeslot",
        header: "Timeslot",
        sortFn: (a: { original: PublicDrawRow }, b: { original: PublicDrawRow }) =>
          a.original.timeslotSort - b.original.timeslotSort ||
          a.original.timeslot.localeCompare(b.original.timeslot),
        meta: { label: "Timeslot", variant: "multiSelect", options: timeslotOptions },
        enableColumnFilter: true,
      },
      {
        id: "room",
        accessorKey: "room",
        header: "Room",
        meta: { label: "Room", variant: "text" },
        enableColumnFilter: false,
      },
      ...(hideInstitutionFilter
        ? []
        : [
            {
              id: "institution",
              accessorFn: (row: PublicDrawRow) => row.institutions.join(", "),
              header: "Institution",
              filterFn: (row: { original: PublicDrawRow }, _columnId: string, filterValue: unknown) => {
                const names = selected(filterValue);
                return names.length === 0 || row.original.institutions.some((name) => names.includes(name));
              },
              meta: { label: "Institution", variant: "multiSelect" as const, options: institutionOptions },
              enableColumnFilter: true,
              enableHiding: false,
              enableSorting: false,
            },
          ]),
      {
        id: "affirmative",
        accessorKey: "affirmative",
        header: "Affirmative",
        cell: ({ row }) => (
          <TeamWithLogo logo={row.original.affirmativeLogo} reserve={hasLogos}>
            <span className="whitespace-nowrap">{row.original.affirmative}</span>
          </TeamWithLogo>
        ),
        filterFn: (row, _columnId, filterValue) =>
          matchesTeamSearch(row.original.affirmativeSearch, String(filterValue ?? "")) ||
          matchesTeamSearch(row.original.negativeSearch, String(filterValue ?? "")),
        meta: {
          label: "Affirmative",
          variant: "text",
          placeholder: "Search teams…",
          width: DRAW_SIDE_COLUMN_WIDTH,
        },
        enableColumnFilter: true,
      },
      {
        id: "negative",
        accessorKey: "negative",
        header: "Negative",
        cell: ({ row }) =>
          row.original.bye ? (
            <TeamWithLogo logo={null} reserve={hasLogos}>
              <ByeChip />
            </TeamWithLogo>
          ) : (
            <TeamWithLogo logo={row.original.negativeLogo} reserve={hasLogos}>
              <span className="whitespace-nowrap">{row.original.negative}</span>
            </TeamWithLogo>
          ),
        meta: { label: "Negative", variant: "text", width: DRAW_SIDE_COLUMN_WIDTH },
        enableColumnFilter: false,
      },
      {
        id: "comments",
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
    ];
    return list;
  }, [
    venueOptions,
    dateOptions,
    timeslotOptions,
    institutionOptions,
    hasLogos,
    hideInstitutionFilter,
  ]);

  const initialFilters = [
    state.venues.length ? { id: "venue", value: state.venues } : null,
    state.dates.length ? { id: "date", value: state.dates } : null,
    state.timeslots.length ? { id: "timeslot", value: state.timeslots } : null,
    !hideInstitutionFilter && state.institutions.length
      ? { id: "institution", value: state.institutions }
      : null,
    state.search ? { id: "affirmative", value: state.search } : null,
  ].filter((item) => item !== null);

  const { table } = useDataTable({
    mode: "client",
    syncUrl: false,
    data: rows,
    columns,
    getRowId: (row) => row.id,
    initialState: {
      sorting: state.sorting,
      columnFilters: initialFilters,
      columnVisibility: {
        institution: false,
        ...Object.fromEntries(state.hidden.map((id) => [id, false])),
      },
      pagination: { pageIndex: 0, pageSize: Number.MAX_SAFE_INTEGER },
    },
  });

  const filters = table.state.columnFilters;
  const sorting = table.state.sorting;
  const visibility = table.state.columnVisibility;
  const latest = React.useRef(state);
  latest.current = state;

  React.useEffect(() => {
    const value = (id: string) => filters.find((filter) => filter.id === id)?.value;
    const next: DivisionTableState = {
      venues: selected(value("venue")),
      dates: selected(value("date")),
      timeslots: selected(value("timeslot")),
      institutions: hideInstitutionFilter ? latest.current.institutions : selected(value("institution")),
      search: typeof value("affirmative") === "string" ? String(value("affirmative")) : "",
      sorting: sorting
        .filter((item) => SORTS.has(item.id as DivisionSortKey))
        .map((item) => ({ id: item.id as DivisionSortKey, desc: item.desc })),
      hidden: ["venue", "date", "timeslot", "room", "affirmative", "negative", "comments"].filter(
        (id) => visibility[id] === false
      ),
    };
    const prev = latest.current;
    if (JSON.stringify(next) !== JSON.stringify(prev)) onState(next);
  }, [filters, sorting, visibility, hideInstitutionFilter, onState]);

  return (
    <DataTable table={table} aria-label={ariaLabel} pagination={false}>
      <DataTableToolbar table={table} />
    </DataTable>
  );
}
