"use client";

import { Button, Card, Input, Select, Table, type TableColumnsType } from "antd";
import { EmptyNote } from "@/components/empty-note";
import { useMemo, useState } from "react";
import { CloseOutlined } from "@ant-design/icons";
import { ByeComment } from "@/components/bye-comment";
import { DivisionChip } from "@/components/division-chip";
import { TeamWithLogo } from "@/components/team-with-logo";
import type { PublicDrawRow } from "./types";

function naturalCompare(a: string, b: string) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

function uniqueOptions(values: string[]) {
  return [...new Set(values.filter(Boolean))]
    .sort(naturalCompare)
    .map((value) => ({ label: value, value }));
}

type SortKey = "divisionSort" | "room" | "affirmative" | "negative" | "comments";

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
export function useVenueDraw(rows: PublicDrawRow[]) {
  const [divisions, setDivisions] = useState<string[]>([]);
  const [institutions, setInstitutions] = useState<string[]>([]);
  const [teamQuery, setTeamQuery] = useState("");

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
    const q = teamQuery.trim().toLowerCase();
    const map = new Map<
      string,
      { name: string; address: string; date: string; dateSort: string; rows: PublicDrawRow[] }
    >();

    for (const row of rows) {
      if (divisions.length && !divisions.includes(row.divisionName)) continue;
      if (institutions.length && !row.institutions.some((name) => institutions.includes(name))) {
        continue;
      }
      if (q && !`${row.affirmative} ${row.negative}`.toLowerCase().includes(q)) continue;

      let venue = map.get(row.venue);
      if (!venue) {
        venue = {
          name: row.venue,
          address: row.venueAddress,
          date: row.date,
          dateSort: row.dateSort,
          rows: [],
        };
        map.set(row.venue, venue);
      } else {
        if (!venue.address && row.venueAddress) venue.address = row.venueAddress;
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
    setDivisions,
    divisionOptions,
    institutions,
    setInstitutions,
    institutionOptions,
    teamQuery,
    setTeamQuery,
  };
}

type VenueDraw = ReturnType<typeof useVenueDraw>;

/** Filters and the draw for one venue. The venue tabs sit in the page header. */
export function PublicDrawVenueView({
  draw,
  venue,
  hideInstitutionFilter,
}: {
  draw: VenueDraw;
  /** The venue on show; undefined when nothing matches the filters. */
  venue: VenueDraw["venues"][number] | undefined;
  hideInstitutionFilter?: boolean;
}) {
  const [sortKey, setSortKey] = useState<SortKey>("room");
  const [sortDesc, setSortDesc] = useState(false);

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
      render: (_, row) => (
        <TeamWithLogo logo={row.affirmativeLogo} reserve={hasLogos}>
          {row.affirmative}
        </TeamWithLogo>
      ),
    },
    {
      key: "negative",
      title: "Negative",
      render: (_, row) => (
        <TeamWithLogo logo={row.negativeLogo} reserve={hasLogos}>
          {row.negative}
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
  const meta = [venue?.date !== "—" ? venue?.date : null, venue?.address]
    .filter(Boolean)
    .join(", ");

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
              <h2 className="text-lg font-semibold">{venue.name}</h2>
              {meta ? (
                <p className="text-sm font-normal text-muted-foreground">{meta}</p>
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
                scroll={{ x: 640 }}
                onChange={(_pagination, _filters, sorter) => {
                  if (Array.isArray(sorter) || !sorter.columnKey) return;
                  setSortKey(sorter.columnKey as SortKey);
                  setSortDesc(sorter.order === "descend");
                }}
              />
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
