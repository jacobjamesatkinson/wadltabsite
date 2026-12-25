"use client";

import { App, Button, Checkbox, Drawer, Segmented } from "antd";
import { useRouter } from "next/navigation";
import * as React from "react";
import {
  BarsOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
  PlusOutlined,
  ProfileOutlined,
  UndoOutlined,
} from "@ant-design/icons";
import {
  autoAllocateVenue,
  clearVenueAllocation,
  setDebateAdjudicator,
} from "@/app/actions/adjudicators";
import { LinkButton } from "@/components/link-button";
import { StatusTag } from "@/components/status-tag";
import { unwrap } from "@/lib/action";
import type {
  AllocationAdjudicator,
  AllocationAssignment,
  AllocationCell,
  AllocationData,
} from "@/lib/adjudicators/load";
import { formatTimeslotTime } from "@/lib/timeslots/format";
import { cn } from "@/lib/utils";
import { AdjudicatorDrawer } from "./adjudicator-drawer";
import {
  buildBookings,
  cellProblems,
  seatIssues,
  type Assessment,
  type Bookings,
} from "./allocation-utils";

type UndoEntry = {
  debateId: string;
  /** Adjudicator that was in the seat before (null = empty). */
  previousAdjudicatorId: string | null;
  /** Adjudicator placed by the action (null = seat cleared). */
  placedAdjudicatorId: string | null;
};

/** The seat the drawer is choosing for. No assignment id means a new seat. */
type Target = { debateId: string; replaceAssignmentId?: string };

type View = "timeslots" | "list";

export function AllocationGrid({
  data,
  venueId,
  roundName,
  dateLabel,
  statusLabel,
  nextHref,
  venueLinks,
}: {
  data: AllocationData;
  venueId: string;
  roundName: string;
  dateLabel: string | null;
  statusLabel: string;
  /** Shown as a primary button when set. */
  nextHref?: string;
  /** Where each venue's tab goes, by venue id. */
  venueLinks: Record<string, string>;
}) {
  const { message, modal } = App.useApp();
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [target, setTarget] = React.useState<Target | null>(null);
  const [attentionOpen, setAttentionOpen] = React.useState(false);
  const [view, setView] = React.useState<View>("timeslots");
  const [onlyAttention, setOnlyAttention] = React.useState(false);
  const [undoStack, setUndoStack] = React.useState<UndoEntry[]>([]);

  const roundId = data.round.id;
  const venue = data.venues.find((v) => v.id === venueId)!;
  const venueHref = (id: string) => venueLinks[id] ?? "";

  const adjMap = React.useMemo(
    () => new Map(data.adjudicators.map((a) => [a.id, a])),
    [data.adjudicators]
  );
  const bookings = React.useMemo(() => buildBookings(data), [data]);
  const slotTime = React.useMemo(
    () => new Map(data.timeslots.map((t) => [t.id, formatTimeslotTime(t.startsAt)])),
    [data.timeslots]
  );
  const timeOf = React.useCallback(
    (cell: AllocationCell) => (cell.timeslotId ? (slotTime.get(cell.timeslotId) ?? "") : "no timeslot"),
    [slotTime]
  );

  const allCells = React.useMemo(
    () => data.venues.flatMap((v) => v.cells.map((cell) => ({ venue: v, cell }))),
    [data.venues]
  );
  const problemsByDebate = React.useMemo(() => {
    const map = new Map<string, string[]>();
    for (const { cell } of allCells) {
      map.set(cell.debateId, cellProblems(cell, adjMap, bookings, timeOf(cell)));
    }
    return map;
  }, [allCells, adjMap, bookings, timeOf]);

  const total = allCells.length;
  const allocated = allCells.filter(({ cell }) => cell.assignments.length >= data.panelSize).length;
  const attention = allCells.filter(({ cell }) => (problemsByDebate.get(cell.debateId) ?? []).length > 0);

  // Timeslots that have rooms at this venue (columns) and in the round (drawer ticks).
  const venueSlotIds = new Set(venue.cells.map((c) => c.timeslotId).filter(Boolean));
  const roundSlotIds = new Set(allCells.map(({ cell }) => cell.timeslotId).filter(Boolean));
  const columns = data.timeslots.filter((t) => venueSlotIds.has(t.id));
  const traySlots = data.timeslots.filter((t) => roundSlotIds.has(t.id));

  const visible = (cell: AllocationCell) =>
    !onlyAttention || (problemsByDebate.get(cell.debateId) ?? []).length > 0;

  // Rows: physical rooms (plus a row for debates without a room).
  const roomRows = new Map<string, { label: string; cells: Map<string, AllocationCell[]> }>();
  const roomOrder = [...venue.rooms.map((r) => r.id), "__none"];
  for (const cell of venue.cells) {
    if (!visible(cell)) continue;
    const key = cell.roomId ?? "__none";
    const row = roomRows.get(key) ?? {
      label: cell.roomId ? cell.roomLabel : "No room",
      cells: new Map(),
    };
    const slotKey = cell.timeslotId ?? "__none";
    const list = row.cells.get(slotKey) ?? [];
    list.push(cell);
    row.cells.set(slotKey, list);
    roomRows.set(key, row);
  }
  const orderedRows = roomOrder
    .filter((id) => roomRows.has(id))
    .map((id) => ({ id, ...roomRows.get(id)! }));

  const listCells = [...venue.cells].filter(visible).sort((a, b) => {
    const sa = data.timeslots.findIndex((t) => t.id === a.timeslotId);
    const sb = data.timeslots.findIndex((t) => t.id === b.timeslotId);
    return (
      sa - sb ||
      a.roomLabel.localeCompare(b.roomLabel, undefined, { numeric: true, sensitivity: "base" })
    );
  });

  const targetCell = target
    ? (allCells.find(({ cell }) => cell.debateId === target.debateId)?.cell ?? null)
    : null;
  const replacing =
    targetCell && target?.replaceAssignmentId
      ? (targetCell.assignments.find((a) => a.id === target.replaceAssignmentId) ?? null)
      : null;
  const seatLabel = data.panelSize === 1 ? "Chair" : "Adjudicator";

  const run = (
    fn: () => Promise<{ warnings?: string[] } | void>,
    after?: () => void
  ) =>
    startTransition(async () => {
      try {
        const result = await fn();
        for (const w of result?.warnings ?? []) message.warning(w);
        after?.();
        router.refresh();
      } catch (err) {
        message.error(err instanceof Error ? err.message : "Failed");
        router.refresh();
      }
    });

  const choose = (adj: AllocationAdjudicator, assessment: Assessment) => {
    if (!targetCell || !target) return;
    const cell = targetCell;
    const replaceAssignmentId = target.replaceAssignmentId;
    const previous = replaceAssignmentId
      ? (cell.assignments.find((a) => a.id === replaceAssignmentId)?.adjudicatorId ?? null)
      : null;

    // Someone already judging another room at this time is moved, so free their old seat first.
    const from = assessment.movesFrom
      ? allCells.find(({ cell: c }) => c.debateId === assessment.movesFrom!.debateId)?.cell
      : undefined;
    const oldSeat = from?.assignments.find((a) => a.adjudicatorId === adj.id);

    const entries: UndoEntry[] = [];
    run(
      async () => {
        if (from && oldSeat) {
          unwrap(
            await setDebateAdjudicator({
              debateId: from.debateId,
              adjudicatorId: null,
              replaceAssignmentId: oldSeat.id,
            })
          );
          entries.push({
            debateId: from.debateId,
            previousAdjudicatorId: adj.id,
            placedAdjudicatorId: null,
          });
        }
        try {
          const res = unwrap(
            await setDebateAdjudicator({
              debateId: cell.debateId,
              adjudicatorId: adj.id,
              replaceAssignmentId,
            })
          );
          entries.push({
            debateId: cell.debateId,
            previousAdjudicatorId: previous,
            placedAdjudicatorId: adj.id,
          });
          return res;
        } catch (err) {
          // Put them back where they were rather than leaving them unplaced.
          if (from && oldSeat) {
            await setDebateAdjudicator({ debateId: from.debateId, adjudicatorId: adj.id }).catch(
              () => undefined
            );
          }
          throw err;
        }
      },
      () => {
        setUndoStack((s) => [...s, ...entries]);
        setTarget(null);
      }
    );
  };

  const remove = (cell: AllocationCell, seat: AllocationAssignment) =>
    run(
      () =>
        setDebateAdjudicator({
          debateId: cell.debateId,
          adjudicatorId: null,
          replaceAssignmentId: seat.id,
        }).then((r) => {
          unwrap(r);
        }),
      () => {
        setUndoStack((s) => [
          ...s,
          {
            debateId: cell.debateId,
            previousAdjudicatorId: seat.adjudicatorId,
            placedAdjudicatorId: null,
          },
        ]);
        setTarget(null);
      }
    );

  const undo = () => {
    const entry = undoStack[undoStack.length - 1];
    if (!entry) return;
    const cell = allCells.find(({ cell: c }) => c.debateId === entry.debateId)?.cell;
    if (!cell) {
      setUndoStack((s) => s.slice(0, -1));
      return;
    }
    const current = entry.placedAdjudicatorId
      ? cell.assignments.find((a) => a.adjudicatorId === entry.placedAdjudicatorId)
      : undefined;
    run(
      () =>
        setDebateAdjudicator({
          debateId: entry.debateId,
          adjudicatorId: entry.previousAdjudicatorId,
          replaceAssignmentId: current?.id ?? null,
        }).then((r) => {
          unwrap(r);
        }),
      () => setUndoStack((s) => s.slice(0, -1))
    );
  };

  /** Open the drawer on the first seat with a problem, or the next empty seat. */
  const openFor = (cell: AllocationCell) => {
    const bad = cell.assignments.find((a) => seatIssues(cell, a, adjMap, bookings).length > 0);
    setTarget({ debateId: cell.debateId, replaceAssignmentId: bad?.id });
  };

  const progress = total === 0 ? 0 : Math.round((allocated / total) * 100);

  const seatProps = {
    panelSize: data.panelSize,
    seatLabel,
    target,
    adjMap,
    bookings,
    onAdd: (cell: AllocationCell) => setTarget({ debateId: cell.debateId }),
    onChange: (cell: AllocationCell, seat: AllocationAssignment) =>
      setTarget({ debateId: cell.debateId, replaceAssignmentId: seat.id }),
  };

  return (
    <div className={cn("space-y-3", pending && "pointer-events-none opacity-70")}>
      <header className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="text-muted-foreground">Allocations</span>
          <span className="text-muted-foreground" aria-hidden>
            ›
          </span>
          <h1 className="m-0 text-xl font-bold">{roundName}</h1>
          {dateLabel ? <span className="text-muted-foreground">{dateLabel}</span> : null}
          <StatusTag status={statusLabel} />
        </div>
        <div className="flex-1" />
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span>
              <strong className="font-semibold">{allocated}</strong> of {total} allocated
            </span>
            <span
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
              className="bg-border inline-block h-2 w-20 overflow-hidden rounded-xs"
            >
              <span className="bg-foreground block h-2" style={{ width: `${progress}%` }} />
            </span>
          </div>
          {attention.length > 0 ? (
            <button
              type="button"
              onClick={() => setAttentionOpen(true)}
              className="text-destructive inline-flex cursor-pointer items-center font-bold underline"
            >
              {attention.length} need{attention.length === 1 ? "s" : ""} attention
            </button>
          ) : (
            <span className="text-muted-foreground">Nothing needs attention</span>
          )}
          <Button
            onClick={() =>
              run(() =>
                autoAllocateVenue({ roundId, venueId }).then((res) => {
                  const r = unwrap(res);
                  message.success(
                    `${r.assigned} allocated${r.unfilled ? `, ${r.unfilled} still empty` : ""}`
                  );
                  return { warnings: r.warnings.slice(0, 5) };
                })
              )
            }
          >
            Auto-allocate empty
          </Button>
          {nextHref ? (
            <LinkButton type="primary" href={nextHref}>
              Next: Display
            </LinkButton>
          ) : null}
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-white px-4 py-2.5">
        <div className="max-w-full overflow-x-auto">
          <Segmented
            aria-label="Venue"
            value={venueId}
            onChange={(id) => router.push(venueHref(String(id)))}
            options={data.venues.map((v) => {
              const done = v.cells.filter((c) => c.assignments.length >= data.panelSize).length;
              return {
                value: v.id,
                label: (
                  <>
                    {v.name} <span className="text-xs">{done}/{v.cells.length}</span>
                  </>
                ),
              };
            })}
          />
        </div>
        <div className="flex-1" />
        <Button size="small" disabled={undoStack.length === 0} onClick={undo}>
          <UndoOutlined /> Undo
        </Button>
        <Button
          size="small"
          onClick={() =>
            modal.confirm({
              title: `Remove every allocation at ${venue.name}?`,
              okText: "Remove all",
              okButtonProps: { color: "default", variant: "solid" },
              onOk: () =>
                run(
                  () =>
                    clearVenueAllocation({ roundId, venueId }).then((r) => {
                      unwrap(r);
                    }),
                  () => setUndoStack([])
                ),
            })
          }
        >
          <DeleteOutlined /> Clear
        </Button>
        <Checkbox checked={onlyAttention} onChange={(e) => setOnlyAttention(e.target.checked)}>
          Only debates needing attention
        </Checkbox>
        <Segmented
          aria-label="View"
          value={view}
          onChange={(v) => setView(v as View)}
          options={[
            { value: "list", label: "List", icon: <BarsOutlined /> },
            { value: "timeslots", label: "Timeslots", icon: <ProfileOutlined /> },
          ]}
        />
      </div>

      {view === "timeslots" ? (
        <div className="overflow-x-auto pb-2">
          <div
            className="grid gap-x-2.5 gap-y-2"
            style={{
              gridTemplateColumns: `72px repeat(${Math.max(columns.length, 1)}, minmax(220px, 1fr))`,
              minWidth: 72 + columns.length * 230,
            }}
          >
            <div />
            {columns.map((slot) => {
              const cells = venue.cells.filter((c) => c.timeslotId === slot.id);
              const done = cells.filter((c) => c.assignments.length >= data.panelSize).length;
              return (
                <div key={slot.id} className="flex items-baseline justify-between px-0.5 pb-0.5">
                  <span className="text-[13px] font-semibold">
                    {formatTimeslotTime(slot.startsAt)}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {done} of {cells.length}
                  </span>
                </div>
              );
            })}
            {orderedRows.length === 0 ? (
              <p className="text-muted-foreground col-span-full py-6 text-sm">
                No debates need attention here.
              </p>
            ) : null}
            {orderedRows.map((row) => (
              <React.Fragment key={row.id}>
                <div className="text-foreground/80 pt-2.5 text-[13px] font-medium">
                  {row.label}
                </div>
                {columns.map((slot) => {
                  const cells = row.cells.get(slot.id) ?? [];
                  if (cells.length === 0) {
                    return (
                      <div
                        key={slot.id}
                        className="text-muted-foreground flex min-h-[66px] items-center justify-center text-xs"
                      >
                        {onlyAttention ? "" : "No debate"}
                      </div>
                    );
                  }
                  return (
                    <div key={slot.id} className="space-y-2">
                      {cells.map((cell) => (
                        <DebateCard
                          key={cell.debateId}
                          cell={cell}
                          problems={problemsByDebate.get(cell.debateId) ?? []}
                          {...seatProps}
                        />
                      ))}
                    </div>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {listCells.length === 0 ? (
            <p className="text-muted-foreground py-6 text-sm">No debates need attention here.</p>
          ) : null}
          {listCells.map((cell) => (
            <div
              key={cell.debateId}
              className="grid items-start gap-x-4 gap-y-1 sm:grid-cols-[84px_84px_minmax(0,1fr)]"
            >
              <span className="pt-2.5 text-[13px] font-semibold">{timeOf(cell)}</span>
              <span className="text-foreground/80 pt-2.5 text-[13px] font-medium">
                {cell.roomLabel}
              </span>
              <DebateCard
                cell={cell}
                problems={problemsByDebate.get(cell.debateId) ?? []}
                {...seatProps}
              />
            </div>
          ))}
        </div>
      )}

      <AdjudicatorDrawer
        open={Boolean(target)}
        cell={targetCell}
        seatLabel={seatLabel}
        replacing={replacing}
        adjudicators={data.adjudicators}
        slots={traySlots}
        onClose={() => setTarget(null)}
        onPick={choose}
        onRemove={() => {
          if (targetCell && replacing) remove(targetCell, replacing);
        }}
      />

      <Drawer
        open={attentionOpen}
        onClose={() => setAttentionOpen(false)}
        size={420}
        title={`${attention.length} need${attention.length === 1 ? "s" : ""} attention`}
        destroyOnHidden
      >
        <ul className="m-0 list-none p-0">
          {attention.map(({ venue: v, cell }) => (
            <li key={cell.debateId}>
              <button
                type="button"
                onClick={() => {
                  setAttentionOpen(false);
                  if (v.id === venueId) openFor(cell);
                  else router.push(venueHref(v.id));
                }}
                className="hover:bg-muted block w-full cursor-pointer rounded-md px-2 py-2.5 text-left"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="text-[13px] font-semibold">
                    {v.name}, {cell.roomLabel}
                  </span>
                  <span className="text-muted-foreground text-xs">{timeOf(cell)}</span>
                </span>
                <span className="text-muted-foreground block truncate text-[13px]">
                  {cell.affirmative ?? "TBD"} v {cell.negative ?? "TBD"}
                </span>
                {(problemsByDebate.get(cell.debateId) ?? []).map((p) => (
                  <span key={p} className="text-destructive mt-0.5 flex gap-1.5 text-xs">
                    <ExclamationCircleOutlined className="mt-0.5 shrink-0" />
                    {p}
                  </span>
                ))}
              </button>
            </li>
          ))}
        </ul>
      </Drawer>
    </div>
  );
}

function DebateCard({
  cell,
  problems,
  panelSize,
  seatLabel,
  target,
  adjMap,
  bookings,
  onAdd,
  onChange,
}: {
  cell: AllocationCell;
  problems: string[];
  panelSize: number;
  seatLabel: string;
  target: Target | null;
  adjMap: Map<string, AllocationAdjudicator>;
  bookings: Bookings;
  onAdd: (cell: AllocationCell) => void;
  onChange: (cell: AllocationCell, seat: AllocationAssignment) => void;
}) {
  const choosingHere = target?.debateId === cell.debateId;
  const choosingNew = choosingHere && !target?.replaceAssignmentId;
  const emptySeats = Math.max(0, panelSize - cell.assignments.length);

  return (
    <div
      className={cn(
        "flex min-h-[66px] flex-col gap-1.5 rounded-lg bg-white px-2.5 pt-2 pb-2.5",
        problems.length > 0 && "bg-destructive-tint",
        choosingHere && "outline-foreground outline-2"
      )}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 truncate text-[13px] font-medium">
          {cell.affirmative ?? "TBD"} v {cell.negative ?? "TBD"}
        </span>
        {cell.division ? (
          <span className="text-muted-foreground shrink-0 text-xs">{cell.division}</span>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        {cell.assignments.map((seat) => {
          const bad = seatIssues(cell, seat, adjMap, bookings).length > 0;
          const active = choosingHere && target?.replaceAssignmentId === seat.id;
          return (
            <button
              key={seat.id}
              type="button"
              aria-label={`Change ${seatLabel.toLowerCase()}, ${seat.adjudicatorName}`}
              onClick={() => onChange(cell, seat)}
              className={cn(
                "inline-flex h-6 max-w-full cursor-pointer items-center rounded-xs border border-foreground bg-white px-2 hover:bg-subtle",
                bad && "text-destructive",
                active && "outline-foreground outline-2"
              )}
            >
              <span className="truncate text-[13px] font-semibold">{seat.adjudicatorName}</span>
            </button>
          );
        })}
        {Array.from({ length: emptySeats }).map((_, i) =>
          choosingNew && i === 0 ? (
            <span
              key={`seat-${i}`}
              className="bg-primary inline-flex h-6 items-center rounded-xs px-2 text-[13px] font-semibold"
            >
              Choosing {seatLabel.toLowerCase()}
            </span>
          ) : (
            <button
              key={`seat-${i}`}
              type="button"
              onClick={() => onAdd(cell)}
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-xs border border-dashed border-foreground bg-white px-2 hover:bg-primary text-[13px] font-medium"
            >
              <PlusOutlined className="text-xs" />
              Add {seatLabel.toLowerCase()}
            </button>
          )
        )}
      </div>

      {problems.map((p) => (
        <p key={p} className="text-destructive m-0 flex items-start gap-1.5 text-xs leading-4">
          <ExclamationCircleOutlined className="mt-0.5 shrink-0" />
          {p}
        </p>
      ))}
    </div>
  );
}
