"use client";

import { Button, Card, Input, Select, Table, type TableColumnsType } from "antd";
import { EmptyNote } from "@/components/empty-note";
import { useMemo, useState } from "react";
import { CloseOutlined, EnvironmentOutlined } from "@ant-design/icons";
import { DivisionChip } from "@/components/division-chip";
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

export function PublicDrawVenueView({
  rows,
  lockedInstitutions,
}: {
  rows: PublicDrawRow[];
  /** When set, debates are already institution-scoped and the filter is hidden. */
  lockedInstitutions?: string[];
}) {
  const [venues, setVenues] = useState<string[]>([]);
  const [divisions, setDivisions] = useState<string[]>([]);
  const [institutions, setInstitutions] = useState<string[]>(lockedInstitutions ?? []);
  const [teamQuery, setTeamQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("room");
  const [sortDesc, setSortDesc] = useState(false);
  const institutionFilterLocked = Boolean(lockedInstitutions?.length);

  const venueOptions = useMemo(() => uniqueOptions(rows.map((r) => r.venue)), [rows]);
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

  const filtered = useMemo(() => {
    const q = teamQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (venues.length && !venues.includes(r.venue)) return false;
      if (divisions.length && !divisions.includes(r.divisionName)) return false;
      if (institutions.length && !r.institutions.some((name) => institutions.includes(name))) {
        return false;
      }
      if (q && !`${r.affirmative} ${r.negative}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [rows, venues, divisions, institutions, teamQuery]);

  const grouped = useMemo(() => {
    const map = new Map<
      string,
      {
        venue: string;
        address: string;
        date: string;
        dateSort: string;
        slots: Map<string, { sort: number; label: string; rows: PublicDrawRow[] }>;
      }
    >();

    for (const row of filtered) {
      let group = map.get(row.venue);
      if (!group) {
        group = {
          venue: row.venue,
          address: row.venueAddress,
          date: row.date,
          dateSort: row.dateSort,
          slots: new Map(),
        };
        map.set(row.venue, group);
      } else {
        if (!group.address && row.venueAddress) group.address = row.venueAddress;
        // Prefer a real roster-derived date over blank; otherwise keep the first.
        if ((!group.dateSort || group.date === "—") && row.dateSort) {
          group.date = row.date;
          group.dateSort = row.dateSort;
        }
      }

      const slotKey = row.timeslotId ?? row.timeslot;
      let slot = group.slots.get(slotKey);
      if (!slot) {
        slot = { sort: row.timeslotSort, label: row.timeslot, rows: [] };
        group.slots.set(slotKey, slot);
      }
      slot.rows.push(row);
    }

    const cmp = (a: PublicDrawRow, b: PublicDrawRow) => {
      let result: number;
      if (sortKey === "divisionSort") {
        result = a.divisionSort - b.divisionSort || a.divisionName.localeCompare(b.divisionName);
      } else if (sortKey === "room") {
        result = naturalCompare(a.room, b.room);
      } else {
        result = String(a[sortKey] ?? "").localeCompare(String(b[sortKey] ?? ""));
      }
      return sortDesc ? -result : result;
    };

    return [...map.values()]
      .sort(
        (a, b) =>
          (a.dateSort || "9999-99-99").localeCompare(b.dateSort || "9999-99-99") ||
          naturalCompare(a.venue, b.venue)
      )
      .map((group) => ({
        venue: group.venue,
        address: group.address,
        date: group.date,
        slots: [...group.slots.values()]
          .sort((a, b) => a.sort - b.sort || naturalCompare(a.label, b.label))
          .map((slot) => ({
            ...slot,
            rows: [...slot.rows].sort(cmp),
          })),
      }));
  }, [filtered, sortKey, sortDesc]);

  const baseColumns: TableColumnsType<PublicDrawRow> = [
    { key: "room", title: "Room", dataIndex: "room", width: 110 },
    {
      key: "divisionSort",
      title: "Division",
      width: 150,
      render: (_, row) => <DivisionChip name={row.divisionName} color={row.divisionChipColor} />,
    },
    { key: "affirmative", title: "Affirmative", dataIndex: "affirmative" },
    { key: "negative", title: "Negative", dataIndex: "negative" },
    { key: "comments", title: "Comments", dataIndex: "comments" },
  ];
  const columns: typeof baseColumns = baseColumns.map((column) => ({
    ...column,
    // Rows are already sorted above, so every venue shares one sort.
    sorter: true,
    sortDirections: ["ascend", "descend", "ascend"],
    sortOrder: sortKey === column.key ? (sortDesc ? "descend" : "ascend") : null,
  }));

  const hasFilters =
    venues.length > 0 ||
    divisions.length > 0 ||
    (!institutionFilterLocked && institutions.length > 0) ||
    teamQuery.trim();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <MultiFilter title="Venue" options={venueOptions} value={venues} onChange={setVenues} />
        <MultiFilter
          title="Division"
          options={divisionOptions}
          value={divisions}
          onChange={setDivisions}
        />
        {institutionFilterLocked ? null : (
          <MultiFilter
            title="Institution"
            options={institutionOptions}
            value={institutions}
            onChange={setInstitutions}
          />
        )}
        <Input
          value={teamQuery}
          onChange={(e) => setTeamQuery(e.target.value)}
          placeholder="Search teams…"
          aria-label="Search teams"
          allowClear
          className="w-full! sm:w-52!"
        />
        {hasFilters ? (
          <Button
            type="dashed"
            icon={<CloseOutlined />}
            onClick={() => {
              setVenues([]);
              setDivisions([]);
              if (!institutionFilterLocked) setInstitutions([]);
              setTeamQuery("");
            }}
          >
            Reset
          </Button>
        ) : null}
      </div>

      {grouped.length === 0 ? (
        <EmptyNote>No debates match the current filters</EmptyNote>
      ) : (
        <div className="space-y-6">
          {grouped.map((group) => {
            const meta = [group.date !== "—" ? group.date : null, group.address || null]
              .filter(Boolean)
              .join(" · ");
            return (
              <Card
                key={group.venue}
                styles={{ body: { padding: 0 } }}
                title={
                  <div className="py-3 whitespace-normal">
                    <h2 className="text-lg font-semibold">
                      <EnvironmentOutlined /> {group.venue}
                    </h2>
                    {meta ? (
                      <p className="text-sm font-normal text-muted-foreground">{meta}</p>
                    ) : null}
                  </div>
                }
              >
                {group.slots.map((slot) => (
                  <div key={`${group.venue}-${slot.label}`}>
                    <h3 className="bg-accent px-4 py-2 text-sm font-semibold">{slot.label}</h3>
                    <Table
                      size="medium"
                      rowKey="id"
                      aria-label={`${group.venue}, ${slot.label}`}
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
            );
          })}
        </div>
      )}
    </div>
  );
}
