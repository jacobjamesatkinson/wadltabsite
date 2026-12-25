"use client";

import { Button, Card, Input, Select, Table, type TableColumnsType } from "antd";
import { EmptyNote } from "@/components/empty-note";
import { useMemo } from "react";
import { CalendarOutlined, CloseOutlined, EnvironmentOutlined } from "@ant-design/icons";
import { ByeChip } from "@/components/bye-chip";
import { ByeComment } from "@/components/bye-comment";
import { DivisionChip } from "@/components/division-chip";
import { TeamWithLogo } from "@/components/team-with-logo";
import { DRAW_SIDE_COLUMN_WIDTH } from "./side-column";
import type { VenueSortKey } from "@/lib/draw-prefs";
import { matchesTeamSearch } from "@/lib/teams/display-name";
import type { PublicDrawRow } from "./types";

function naturalCompare(a: string, b: string) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

function uniqueOptions(values: string[]) {
  return [...new Set(values.filter(Boolean))]
    .sort(naturalCompare)
    .map((value) => ({ label: value, value }));
}

type SortKey = VenueSortKey;

function matchesSearch(row: PublicDrawRow, query: string) {
  return (
    matchesTeamSearch(row.affirmativeSearch, query) ||
    matchesTeamSearch(row.negativeSearch, query)
  );
}

function MultiFilter({
  title,
  options,
  value,
  onChange,
}: {
  title: string;
  options: Array<{ label: string; value: string }>;
  value: string[];
  onChange: (next: string[]) => void;
}) {
  return (
    <Select
      mode="multiple"
      allowClear
      className="min-w-36 max-sm:w-full"
      popupMatchSelectWidth={false}
      maxTagCount={1}
      showSearch={{ optionFilterProp: "label" }}
      aria-label={`Filter by ${title}`}
      placeholder={title}
      value={value}
      onChange={onChange}
      options={options}
    />
  );
}

/**
 * Filters for the venue view, plus the venues that still have debates under them
 * (in debate-night order), so searching for a team leads to its venue.
 */
export function useVenueDraw(
  rows: PublicDrawRow[],
  filters: {
    divisions: string[];
    institutions: string[];
    teamQuery: string;
    setDivisions: (next: string[]) => void;
    setInstitutions: (next: string[]) => void;
    setTeamQuery: (next: string) => void;
  }
) {
  const { divisions, institutions, teamQuery } = filters;

  const divisionOptions = useMemo(() => {
    const byName = new Map<string, number>();
    for (const r of rows) {
      if (!r.divisionName) continue;
      const prev = byName.get(r.divisionName);
      if (prev == null || r.divisionSort < prev) {
        byName.set(r.divisionName, r.divisionSort);
      }
    }
    return [...byName.entries()]
      .sort((a, b) => a[1] - b[1] || naturalCompare(a[0], b[0]))
      .map(([value]) => ({ label: value, value }));
  }, [rows]);
  const institutionOptions = useMemo(
    () => uniqueOptions(rows.flatMap((r) => r.institutions)),
    [rows]
  );

  const venues = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        address: string;
        mapUrl: string;
        date: string;
        dateSort: string;
        rows: PublicDrawRow[];
      }
    >();

    for (const row of rows) {
      if (divisions.length && !divisions.includes(row.divisionName)) continue;
      if (institutions.length && !row.institutions.some((name) => institutions.includes(name))) {
        continue;
      }
      if (!matchesSearch(row, teamQuery)) continue;

      let venue = map.get(row.venue);
      if (!venue) {
        venue = {
          name: row.venue,
          address: row.venueAddress,
          mapUrl: row.venueMapUrl,
          date: row.date,
          dateSort: row.dateSort,
          rows: [],
        };
        map.set(row.venue, venue);
      } else {
        if (!venue.address && row.venueAddress) venue.address = row.venueAddress;
        if (!venue.mapUrl && row.venueMapUrl) venue.mapUrl = row.venueMapUrl;
        // Prefer a real roster-derived date over blank; otherwise keep the first.
        if ((!venue.dateSort || venue.date === "—") && row.dateSort) {
          venue.date = row.date;
          venue.dateSort = row.dateSort;
        }
      }
      venue.rows.push(row);
    }

    return [...map.values()].sort(
      (a, b) =>
        (a.dateSort || "9999-99-99").localeCompare(b.dateSort || "9999-99-99") ||
        naturalCompare(a.name, b.name)
    );
  }, [rows, divisions, institutions, teamQuery]);

  return {
    venues,
    divisions,
    setDivisions: filters.setDivisions,
    divisionOptions,
    institutions,
    setInstitutions: filters.setInstitutions,
    institutionOptions,
    teamQuery,
    setTeamQuery: filters.setTeamQuery,
  };
}

type VenueDraw = ReturnType<typeof useVenueDraw>;

/** Filters and the draw for one venue. The venue tabs sit in the page header. */
export function PublicDrawVenueView({
  draw,
  venue,
  hideInstitutionFilter,
  sortKey,
  sortDesc,
  onSort,
}: {
  draw: VenueDraw;
  /** The venue on show; undefined when nothing matches the filters. */
  venue: VenueDraw["venues"][number] | undefined;
  hideInstitutionFilter?: boolean;
  sortKey: SortKey;
  sortDesc: boolean;
  onSort: (key: SortKey, desc: boolean) => void;
}) {

  const slots = useMemo(() => {
    const map = new Map<string, { sort: number; label: string; rows: PublicDrawRow[] }>();
    for (const row of venue?.rows ?? []) {
      const key = row.timeslotId ?? row.timeslot;
      const slot = map.get(key);
      if (slot) slot.rows.push(row);
      else map.set(key, { sort: row.timeslotSort, label: row.timeslot, rows: [row] });
    }

    const cmp = (a: PublicDrawRow, b: PublicDrawRow) => {
      let result: number;
      if (sortKey === "divisionSort") {
        result = a.divisionSort - b.divisionSort || a.divisionName.localeCompare(b.divisionName);
      } else if (sortKey === "room") {
        // Byes have no room, so they stay last either way.
        if (a.bye !== b.bye) return a.bye ? 1 : -1;
        result = naturalCompare(a.room, b.room);
      } else {
        result = String(a[sortKey] ?? "").localeCompare(String(b[sortKey] ?? ""));
      }
      return sortDesc ? -result : result;
    };

    return [...map.values()]
      .sort((a, b) => a.sort - b.sort || naturalCompare(a.label, b.label))
      .map((slot) => ({ ...slot, rows: slot.rows.sort(cmp) }));
  }, [venue, sortKey, sortDesc]);

  const hasLogos = venue?.rows.some((r) => r.affirmativeLogo || r.negativeLogo) ?? false;
  const baseColumns: TableColumnsType<PublicDrawRow> = [
    { key: "room", title: "Room", dataIndex: "room", width: 110 },
    {
      key: "divisionSort",
      title: "Division",
      width: 150,
      render: (_, row) => <DivisionChip name={row.divisionName} color={row.divisionChipColor} />,
    },
    {
      key: "affirmative",
      title: "Affirmative",
      width: DRAW_SIDE_COLUMN_WIDTH,
      render: (_, row) => (
        <TeamWithLogo logo={row.affirmativeLogo} reserve={hasLogos}>
          <span className="whitespace-nowrap">{row.affirmative}</span>
        </TeamWithLogo>
      ),
    },
    {
      key: "negative",
      title: "Negative",
      width: DRAW_SIDE_COLUMN_WIDTH,
      render: (_, row) =>
        row.bye ? (
          <TeamWithLogo logo={null} reserve={hasLogos}>
            <ByeChip />
          </TeamWithLogo>
        ) : (
          <TeamWithLogo logo={row.negativeLogo} reserve={hasLogos}>
            <span className="whitespace-nowrap">{row.negative}</span>
          </TeamWithLogo>
        ),
    },
    {
      key: "comments",
      title: "Comments",
      render: (_, row) =>
        row.bye ? <ByeComment team={row.affirmative} round={row.roundName} /> : row.comments,
    },
  ];
  const columns: typeof baseColumns = baseColumns.map((column) => ({
    ...column,
    // Rows are already sorted above, so every timeslot shares one sort.
    sorter: true,
    sortDirections: ["ascend", "descend", "ascend"],
    sortOrder: sortKey === column.key ? (sortDesc ? "descend" : "ascend") : null,
  }));

  const hasFilters =
    draw.divisions.length > 0 || draw.institutions.length > 0 || draw.teamQuery.trim();
  const date = venue?.date && venue.date !== "—" ? venue.date : "";
  const mapsHref = venue?.address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue.address)}`
    : "";
  const venueMapHref = venue?.mapUrl && /^https?:\/\//i.test(venue.mapUrl) ? venue.mapUrl : "";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <MultiFilter
          title="Division"
          options={draw.divisionOptions}
          value={draw.divisions}
          onChange={draw.setDivisions}
        />
        {hideInstitutionFilter ? null : (
          <MultiFilter
            title="Institution"
            options={draw.institutionOptions}
            value={draw.institutions}
            onChange={draw.setInstitutions}
          />
        )}
        <Input
          value={draw.teamQuery}
          onChange={(e) => draw.setTeamQuery(e.target.value)}
          placeholder="Search teams…"
          aria-label="Search teams"
          allowClear
          className="w-full! sm:w-52!"
        />
        {hasFilters ? (
          <Button
            icon={<CloseOutlined />}
            onClick={() => {
              draw.setDivisions([]);
              draw.setInstitutions([]);
              draw.setTeamQuery("");
            }}
          >
            Reset
          </Button>
        ) : null}
      </div>

      {!venue ? (
        <EmptyNote>No debates match the current filters</EmptyNote>
      ) : (
        <Card
          styles={{ body: { padding: "0 16px 16px" } }}
          title={
            <div className="py-3 whitespace-normal">
              <h2 className="text-2xl font-semibold">{venue.name}</h2>
              {date ? (
                <p className="mt-1 flex items-center gap-2 text-sm font-normal text-muted-foreground">
                  <CalendarOutlined aria-hidden />
                  <span>{date}</span>
                </p>
              ) : null}
              {venue.address || venueMapHref ? (
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-normal">
                  {venue.address ? (
                    <a
                      href={mapsHref}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2"
                    >
                      <EnvironmentOutlined aria-hidden />
                      {venue.address}
                    </a>
                  ) : null}
                  {venueMapHref ? (
                    <a href={venueMapHref} target="_blank" rel="noreferrer">
                      Venue map
                    </a>
                  ) : null}
                </p>
              ) : null}
            </div>
          }
        >
          {slots.map((slot) => (
            <div key={`${venue.name}-${slot.label}`}>
              <h3 className="pt-3 pb-2 text-sm font-semibold">{slot.label}</h3>
              <Table
                size="medium"
                rowKey="id"
                aria-label={`${venue.name}, ${slot.label}`}
                columns={columns}
                dataSource={slot.rows}
                pagination={false}
                tableLayout="fixed"
                scroll={{ x: 640 }}
                onChange={(_pagination, _filters, sorter) => {
                  if (Array.isArray(sorter) || !sorter.columnKey) return;
                  onSort(sorter.columnKey as SortKey, sorter.order === "descend");
                }}
              />
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
