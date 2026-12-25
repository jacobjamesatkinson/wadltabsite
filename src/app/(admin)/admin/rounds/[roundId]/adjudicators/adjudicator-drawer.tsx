"use client";

import { Button, Drawer, Input } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import * as React from "react";
import type {
  AllocationAdjudicator,
  AllocationAssignment,
  AllocationCell,
  AllocationTimeslot,
} from "@/lib/adjudicators/load";
import { formatTimeslotTime } from "@/lib/timeslots/format";
import { cn } from "@/lib/utils";
import {
  assess,
  describeForCandidate,
  isBlocking,
  type Assessment,
} from "./allocation-utils";

type Candidate = {
  adj: AllocationAdjudicator;
  assessment: Assessment;
  reason: string;
  tone: "ok" | "move" | "bad";
  selectable: boolean;
  /** 1-9 shortcut, when there is one. */
  shortcut: number | null;
};

type Group = { id: string; title: string; note: string; items: Candidate[] };

function dropMeridiem(time: string) {
  return time.replace(/\s?[ap]\.?m\.?$/i, "");
}

export function AdjudicatorDrawer({
  open,
  cell,
  seatLabel,
  replacing,
  adjudicators,
  slots,
  onClose,
  onPick,
  onRemove,
}: {
  open: boolean;
  cell: AllocationCell | null;
  seatLabel: string;
  /** The seat being changed; null when filling an empty seat. */
  replacing: AllocationAssignment | null;
  adjudicators: AllocationAdjudicator[];
  /** Every timeslot in the round, for the availability ticks. */
  slots: AllocationTimeslot[];
  onClose: () => void;
  onPick: (adj: AllocationAdjudicator, assessment: Assessment) => void;
  onRemove: () => void;
}) {
  const [query, setQuery] = React.useState("");

  // Start every opening with a clean search.
  React.useEffect(() => {
    if (open) setQuery("");
  }, [open, cell?.debateId, replacing?.id]);

  const slot = cell?.timeslotId ? slots.find((s) => s.id === cell.timeslotId) : undefined;
  const time = slot ? formatTimeslotTime(slot.startsAt) : "no timeslot";

  const groups = React.useMemo<Group[]>(() => {
    if (!cell) return [];
    const q = query.trim().toLowerCase();
    const seated = new Set(cell.assignments.map((a) => a.adjudicatorId));

    const best: Candidate[] = [];
    const placed: Candidate[] = [];
    const problem: Candidate[] = [];

    for (const adj of adjudicators) {
      if (seated.has(adj.id)) continue;
      if (
        q &&
        !adj.name.toLowerCase().includes(q) &&
        !adj.ownInstitutionNames.some((n) => n.toLowerCase().includes(q))
      ) {
        continue;
      }
      const assessment = assess(adj, cell);
      const blocking = assessment.issues.filter(isBlocking);
      const soft = assessment.issues.filter((i) => !isBlocking(i));
      const base = { adj, assessment, shortcut: null };

      if (blocking.length > 0) {
        problem.push({
          ...base,
          selectable: false,
          tone: "bad",
          reason: [...blocking, ...soft].map((i) => describeForCandidate(i, time)).join(". "),
        });
      } else if (assessment.movesFrom) {
        placed.push({
          ...base,
          selectable: true,
          tone: soft.length > 0 ? "bad" : "move",
          reason: [
            `Moves from ${assessment.movesFrom.roomLabel}, leaving it empty`,
            ...soft.map((i) => describeForCandidate(i, time)),
          ].join(". "),
        });
      } else if (soft.length > 0) {
        problem.push({
          ...base,
          selectable: true,
          tone: "bad",
          reason: soft.map((i) => describeForCandidate(i, time)).join(". "),
        });
      } else {
        const count = Object.keys(adj.placements).length;
        best.push({
          ...base,
          selectable: true,
          tone: "ok",
          reason:
            count === 0
              ? "Not placed this round"
              : `Free at ${time}, ${count} debate${count === 1 ? "" : "s"} this round`,
        });
      }
    }

    best.sort(
      (a, b) =>
        Object.keys(a.adj.placements).length - Object.keys(b.adj.placements).length ||
        a.adj.totalAssignments - b.adj.totalAssignments ||
        a.adj.name.localeCompare(b.adj.name)
    );
    placed.sort((a, b) => a.adj.name.localeCompare(b.adj.name));
    problem.sort(
      (a, b) =>
        Number(b.selectable) - Number(a.selectable) || a.adj.name.localeCompare(b.adj.name)
    );

    const result: Group[] = [
      { id: "best", title: "Best fits", note: "Free, available, no conflict", items: best },
      {
        id: "placed",
        title: `Already placed at ${time}`,
        note: "Picking moves them",
        items: placed,
      },
      {
        id: "problem",
        title: "Has a problem",
        note: "Own school can still be picked",
        items: problem,
      },
    ].filter((g) => g.items.length > 0);

    let n = 0;
    for (const g of result) {
      for (const item of g.items) {
        if (item.selectable) {
          n += 1;
          if (n <= 9) item.shortcut = n;
        }
      }
    }
    return result;
  }, [adjudicators, cell, query, time]);

  const selectable = React.useMemo(
    () => groups.flatMap((g) => g.items).filter((i) => i.selectable),
    [groups]
  );

  // 1-9 pick the matching row, unless the person is typing in the search box.
  const latest = React.useRef({ selectable, onPick });
  latest.current = { selectable, onPick };
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && /^(input|textarea|select)$/i.test(target.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (!/^[1-9]$/.test(e.key)) return;
      const item = latest.current.selectable[Number(e.key) - 1];
      if (item) {
        e.preventDefault();
        latest.current.onPick(item.adj, item.assessment);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <Drawer
      open={open && Boolean(cell)}
      onClose={onClose}
      mask={false}
      size={420}
      closable={false}
      destroyOnHidden
      aria-label="Choose an adjudicator"
      title={
        cell ? (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm leading-5 font-semibold">
                {replacing ? `Change ${seatLabel.toLowerCase()}` : seatLabel} for {cell.roomLabel},{" "}
                {time}
              </div>
              <div className="text-muted-foreground text-[13px] font-normal">
                {cell.affirmative ?? "TBD"} v {cell.negative ?? "TBD"}
                {cell.division ? `, ${cell.division}` : ""}
              </div>
            </div>
            <Button size="small" onClick={onClose}>
              Cancel <kbd className="px-1 text-xs font-normal">Esc</kbd>
            </Button>
          </div>
        ) : null
      }
      styles={{ body: { padding: 0, display: "flex", flexDirection: "column" } }}
    >
      <div className="bg-muted space-y-2 px-4 py-3">
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Find by name or school"
          aria-label="Find an adjudicator"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onPressEnter={() => {
            const first = selectable[0];
            if (first) onPick(first.adj, first.assessment);
          }}
        />
        {replacing ? (
          <Button size="small" onClick={onRemove}>
            Remove {replacing.adjudicatorName}
          </Button>
        ) : null}
      </div>

      <div
        aria-hidden
        className="text-muted-foreground flex justify-end gap-[3px] px-4 pt-2 pr-6 text-[11px]"
      >
        {slots.map((s) => (
          <span
            key={s.id}
            className={cn(
              "w-7 text-center",
              s.id === cell?.timeslotId && "text-foreground font-semibold"
            )}
          >
            {dropMeridiem(formatTimeslotTime(s.startsAt))}
          </span>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-1 pb-2">
        {groups.length === 0 ? (
          <p className="text-muted-foreground px-4 py-6 text-sm">
            No adjudicators match “{query}”.
          </p>
        ) : null}
        {groups.map((g) => (
          <section key={g.id} aria-label={g.title}>
            <h3 className="m-0 flex justify-between px-3 pt-3 pb-1 text-xs font-semibold">
              {g.title}
              <span className="text-muted-foreground font-normal">{g.note}</span>
            </h3>
            {g.items.map((item) => (
              <CandidateRow
                key={item.adj.id}
                item={item}
                slots={slots}
                currentSlotId={cell?.timeslotId ?? null}
                first={item === selectable[0]}
                onPick={() => onPick(item.adj, item.assessment)}
              />
            ))}
          </section>
        ))}
      </div>

      <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 bg-muted gap-y-1 px-4 py-2 text-xs">
        <Legend className="bg-foreground" label="Placed" />
        <Legend className="bg-primary" label="Free" />
        <Legend className="bg-subtle" label="Not available" />
        <span className="flex-1" />
        <span>
          <kbd className="font-bold">1</kbd>–<kbd className="font-bold">9</kbd>{" "}
          to pick
        </span>
      </div>
    </Drawer>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("block h-2 w-3.5", className)} />
      {label}
    </span>
  );
}

function CandidateRow({
  item,
  slots,
  currentSlotId,
  first,
  onPick,
}: {
  item: Candidate;
  slots: AllocationTimeslot[];
  currentSlotId: string | null;
  first: boolean;
  onPick: () => void;
}) {
  const { adj } = item;
  const label = slots
    .map((s) => {
      const state = adj.placements[s.id]
        ? "placed"
        : adj.unavailableTimeslotIds.includes(s.id)
          ? "not available"
          : "free";
      return `${formatTimeslotTime(s.startsAt)} ${state}`;
    })
    .join(", ");

  return (
    <button
      type="button"
      disabled={!item.selectable}
      onClick={onPick}
      className={cn(
        "grid w-full grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-0.5 rounded-md py-1.5 pr-3 pl-2.5 text-left",
        item.selectable ? "hover:bg-muted cursor-pointer" : "cursor-not-allowed opacity-60",
        first && "bg-accent hover:bg-accent"
      )}
    >
      <span
        className={cn(
          "h-5 w-5 rounded-sm text-center text-xs leading-5",
          item.shortcut && "bg-subtle"
        )}
      >
        {item.shortcut ?? ""}
      </span>
      <span className="truncate text-[13px] font-semibold">{adj.name}</span>
      <span className="flex gap-[3px]" role="img" aria-label={label}>
        {slots.map((s) => {
          const placedHere = adj.placements[s.id];
          const away = adj.unavailableTimeslotIds.includes(s.id);
          return (
            <span
              key={s.id}
              className={cn(
                "block h-2 w-7",
                placedHere
                  ? "bg-foreground"
                  : away
                    ? "bg-subtle"
                    : "bg-primary",
                s.id === currentSlotId && "outline-foreground outline-2 outline-offset-1"
              )}
            />
          );
        })}
      </span>
      <span className="text-muted-foreground col-start-2 min-w-0 truncate text-xs">
        {adj.ownInstitutionNames[0] ?? "Independent"}
      </span>
      <span
        className={cn(
          "col-span-2 col-start-2 text-xs",
          item.tone === "bad" && "text-destructive",
          item.tone === "move" && "text-foreground font-medium",
          item.tone === "ok" && "text-muted-foreground"
        )}
      >
        {item.reason}
      </span>
    </button>
  );
}
