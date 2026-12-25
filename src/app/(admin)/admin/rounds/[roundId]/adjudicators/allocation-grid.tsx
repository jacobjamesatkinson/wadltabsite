"use client";

import {
  BarsOutlined,
  CheckCircleFilled,
  CloseOutlined,
  SwapOutlined,
  TableOutlined,
  UndoOutlined,
} from "@ant-design/icons";
import { App, Button, Checkbox, Progress, Segmented } from "antd";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { autoAllocateVenue, savePanels } from "@/app/actions/adjudicators";
import { LinkButton } from "@/components/link-button";
import { StatusTag } from "@/components/status-tag";
import { unwrap } from "@/lib/action";
import type { AllocationCell, AllocationData } from "@/lib/adjudicators/load";
import {
  applyChanges,
  checkChanges,
  clearPanels,
  isAllocated,
  moveSeat,
  placeAdjudicator,
  removeSeats,
  roomNotes,
  swapPanels,
  swapSeats,
  timeOf,
  undoChanges,
  type PanelChange,
} from "@/lib/adjudicators/rules";
import { cn } from "@/lib/utils";
import { AdjudicatorDrawer, type DrawerTarget } from "./adjudicator-drawer";
import { DebateCard, type CardActions } from "./debate-card";

type View = "timeslots" | "list";
type Optimistic = { changes: PanelChange[]; accepted: Set<string> };

export function AllocationGrid({
  data: saved,
  venueId,
  isAdmin,
  statusLabel,
  nextHref,
  venueLinks,
  initialDebateId,
}: {
  data: AllocationData;
  venueId: string;
  /** Admins can accept problems and open record pages. */
  isAdmin: boolean;
  statusLabel: string;
  nextHref?: string;
  /** Where each venue's tab goes, by venue id. */
  venueLinks: Record<string, string>;
  /** Open the drawer on this debate. */
  initialDebateId?: string;
}) {
  const { message, modal } = App.useApp();
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  // Changes show straight away and are replaced by the saved data when it arrives.
  const [data, showChanges] = React.useOptimistic(saved, (current, next: Optimistic) =>
    applyChanges(current, next.changes, (d, a) => next.accepted.has(`${d}|${a}`))
  );
  const [target, setTarget] = React.useState<DrawerTarget | null>(
    initialDebateId ? { debateIds: [initialDebateId], role: "chair" } : null
  );
  const [view, setView] = React.useState<View>("timeslots");
  const [onlyProblems, setOnlyProblems] = React.useState(false);
  const [undoStack, setUndoStack] = React.useState<PanelChange[][]>([]);
  const [picked, setPicked] = React.useState<ReadonlySet<string>>(new Set());
  const [anchor, setAnchor] = React.useState<string | null>(null);

  const roundId = data.round.id;
  const venue = data.venues.find((v) => v.id === venueId)!;
  const adjudicators = React.useMemo(
    () => new Map(data.adjudicators.map((a) => [a.id, a])),
    [data.adjudicators]
  );
  const notes = React.useMemo(
    () =>
      new Map(
        data.venues.flatMap((v) =>
          v.cells.map((c) => [c.debateId, roomNotes(data, c, adjudicators)] as const)
        )
      ),
    [data, adjudicators]
  );
  const hasProblem = (cell: AllocationCell) => notes.get(cell.debateId)!.problems.length > 0;

  const done = venue.cells.filter((c) => isAllocated(c, data.panelSize)).length;
  const total = venue.cells.length;
  const problemCount = venue.cells.filter(hasProblem).length;
  const filtering = onlyProblems && problemCount > 0;
  const shown = filtering ? venue.cells.filter(hasProblem) : venue.cells;

  const columns = data.timeslots.filter((t) => venue.cells.some((c) => c.timeslotId === t.id));
  const roomOrder = [...venue.rooms.map((r) => r.id), null];
  const rows = roomOrder
    .map((roomId) => ({
      roomId,
      label: roomId ? venue.rooms.find((r) => r.id === roomId)!.identifier : "No room",
      cells: shown.filter((c) => c.roomId === roomId),
    }))
    .filter((r) => r.cells.length > 0);
  const withoutTime = shown.filter((c) => !c.timeslotId);
  const slotIndex = (c: AllocationCell) => data.timeslots.findIndex((t) => t.id === c.timeslotId);
  const listed = [...shown].sort(
    (a, b) =>
      slotIndex(a) - slotIndex(b) ||
      a.roomLabel.localeCompare(b.roomLabel, undefined, { numeric: true, sensitivity: "base" })
  );

  /* ---------- Saving ---------- */

  const save = (changes: PanelChange[], accepted: Set<string>, onSaved: () => void) =>
    startTransition(async () => {
      showChanges({ changes, accepted });
      try {
        unwrap(await savePanels({ roundId, changes, override: accepted.size > 0 }));
        onSaved();
      } catch (err) {
        message.error(err instanceof Error ? err.message : "Could not save");
        router.refresh();
      }
    });

  /** Check, ask about anything an admin may accept, then save. */
  const commit = (changes: PanelChange[], undoing = false) => {
    if (changes.length === 0) return;
    const { error, warnings } = checkChanges(data, changes);
    if (error) return void message.error(error);
    if (warnings.length > 0 && !isAdmin) return void message.error(warnings[0]!.text);

    const accepted = new Set(warnings.map((w) => `${w.debateId}|${w.adjudicatorId}`));
    const go = () => {
      setTarget(null);
      setPicked(new Set());
      save(changes, accepted, () =>
        setUndoStack((s) => (undoing ? s.slice(0, -1) : [...s, changes]))
      );
    };
    if (warnings.length === 0 || undoing) return go();
    modal.confirm({
      title: "Place them anyway?",
      content: (
        <ul className="m-0 list-disc ps-4">
          {[...new Set(warnings.map((w) => w.text))].map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      ),
      okText: "Place anyway",
      onOk: go,
    });
  };

  const autoAllocate = () =>
    startTransition(async () => {
      try {
        const { changes, unfilled } = unwrap(await autoAllocateVenue({ roundId, venueId }));
        if (changes.length > 0) setUndoStack((s) => [...s, changes]);
        const filled = `${changes.length} debate${changes.length === 1 ? "" : "s"} allocated`;
        if (unfilled === 0) message.success(filled);
        else {
          message.warning(
            `${filled}. ${unfilled} place${unfilled === 1 ? " is" : "s are"} still empty because nobody else is available`,
            6
          );
        }
      } catch (err) {
        message.error(err instanceof Error ? err.message : "Could not allocate");
      }
    });

  /* ---------- Selecting ---------- */

  const selectedCells = venue.cells.filter((c) => picked.has(c.debateId));
  const perSlot = new Map<string | null, AllocationCell[]>();
  for (const cell of selectedCells) {
    perSlot.set(cell.timeslotId, [...(perSlot.get(cell.timeslotId) ?? []), cell]);
  }
  const slotGroups = [...perSlot.values()];
  const onePerSlot = slotGroups.every((g) => g.length === 1);
  const pairs = slotGroups.every((g) => g.length === 2)
    ? slotGroups.map(([a, b]) => [a!.debateId, b!.debateId] as [string, string])
    : null;

  const setMany = (cells: AllocationCell[], checked: boolean) =>
    setPicked((current) => {
      const next = new Set(current);
      for (const c of cells) {
        if (checked) next.add(c.debateId);
        else next.delete(c.debateId);
      }
      return next;
    });

  /** Shift-click takes the block between the last tick and this one, as in a spreadsheet. */
  const select = (cell: AllocationCell, checked: boolean, range: boolean) => {
    const from = range ? shown.find((c) => c.debateId === anchor) : undefined;
    setAnchor(cell.debateId);
    if (!from) return setMany([cell], checked);
    if (view === "list") {
      const [a, b] = [listed.indexOf(from), listed.indexOf(cell)].sort((x, y) => x - y);
      return setMany(listed.slice(a, b! + 1), checked);
    }
    const rowOf = (c: AllocationCell) => rows.findIndex((r) => r.roomId === c.roomId);
    const between = (n: number, x: number, y: number) => n >= Math.min(x, y) && n <= Math.max(x, y);
    setMany(
      shown.filter(
        (c) =>
          between(rowOf(c), rowOf(from), rowOf(cell)) &&
          between(slotIndex(c), slotIndex(from), slotIndex(cell))
      ),
      checked
    );
  };

  const actions: CardActions = {
    panelSize: data.panelSize,
    adjudicators,
    linkRecords: isAdmin,
    choosingFor: new Set(target?.debateIds),
    selected: picked,
    onSelect: select,
    onAdd: (cell, role) => setTarget({ debateIds: [cell.debateId], role }),
    onOpenSeat: (cell, seat) =>
      setTarget({ debateIds: [cell.debateId], role: seat.role, replace: seat.adjudicatorId }),
    onDropOnSeat: (from, to) => commit(swapSeats(data, from, to)),
    onDropOnDebate: (from, debateId) => commit(moveSeat(data, from, debateId)),
  };
  const card = (cell: AllocationCell) => (
    <DebateCard
      key={cell.debateId}
      cell={cell}
      notes={notes.get(cell.debateId)!}
      time={timeOf(data, cell.timeslotId)}
      actions={actions}
    />
  );

  return (
    <div className="space-y-3">
      <nav
        aria-label="Venues"
        className="grid grid-cols-[repeat(auto-fit,minmax(132px,1fr))] gap-2"
      >
        {data.venues.map((v) => {
          const full = v.cells.every((c) => isAllocated(c, data.panelSize));
          const problems = v.cells.filter(hasProblem).length;
          return (
            <Link
              key={v.id}
              href={venueLinks[v.id] ?? ""}
              aria-current={v.id === venueId ? "page" : undefined}
              onClick={() => {
                setPicked(new Set());
                setTarget(null);
              }}
              className={cn(
                "rounded-lg bg-white px-3 py-2 text-inherit! no-underline! transition-colors hover:bg-subtle",
                v.id === venueId && "bg-accent hover:bg-accent"
              )}
            >
              <span className="block truncate text-sm font-semibold">{v.name}</span>
              {v.day ? <span className="block text-xs text-muted-foreground">{v.day}</span> : null}
              <span
                className={cn(
                  "mt-1 flex items-center gap-1 text-xs font-medium",
                  full ? "text-success" : "text-muted-foreground"
                )}
              >
                {full ? <CheckCircleFilled /> : null}
                {full ? "Allocated" : "Unallocated"}
              </span>
              {problems > 0 ? (
                <span className="block text-xs text-destructive">{problems} to fix</span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-lg bg-white px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="m-0 text-xl leading-7 font-bold">{venue.name}</h1>
            {venue.day ? <span className="text-muted-foreground">{venue.day}</span> : null}
            <StatusTag status={statusLabel} />
          </div>
          <div className="mt-1 flex items-center gap-3">
            <Progress
              percent={total === 0 ? 0 : Math.round((done / total) * 100)}
              showInfo={false}
              size="small"
              className="m-0! w-40!"
              aria-label="Debates allocated"
            />
            <span className="text-sm">
              {done} of {total} debates allocated
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            icon={<UndoOutlined />}
            disabled={undoStack.length === 0 || pending}
            onClick={() => commit(undoChanges(undoStack[undoStack.length - 1]!), true)}
          >
            Undo
          </Button>
          <Button
            disabled={venue.cells.every((c) => c.seats.length === 0) || pending}
            onClick={() =>
              modal.confirm({
                title: `Remove everyone from ${venue.name}?`,
                content: "You can undo this until you leave the page.",
                okText: "Remove everyone",
                okButtonProps: { color: "default", variant: "solid" },
                onOk: () => commit(clearPanels(data, venue.cells.map((c) => c.debateId))),
              })
            }
          >
            Clear venue
          </Button>
          <Button
            type={done < total ? "primary" : "default"}
            loading={pending}
            disabled={done === total}
            onClick={autoAllocate}
          >
            Auto-allocate empty debates
          </Button>
          {nextHref ? (
            <LinkButton type={done === total ? "primary" : "default"} href={nextHref}>
              Next: Display
            </LinkButton>
          ) : null}
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p className="m-0 text-[13px] text-muted-foreground">
          <span className="pointer-coarse:hidden">
            Drag someone onto another person to swap them. Tick debates, or shift-click a block, to
            change several at once.
          </span>
          <span className="hidden pointer-coarse:inline">
            Tap someone to replace or swap them. Tick debates to change several at once.
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-4">
          {problemCount > 0 ? (
            <Checkbox checked={onlyProblems} onChange={(e) => setOnlyProblems(e.target.checked)}>
              Only show the {problemCount} to fix
            </Checkbox>
          ) : null}
          <Segmented
            aria-label="Layout"
            value={view}
            onChange={(v) => setView(v as View)}
            options={[
              { value: "timeslots", label: "Grid", icon: <TableOutlined /> },
              { value: "list", label: "List", icon: <BarsOutlined /> },
            ]}
          />
        </div>
      </div>

      {view === "timeslots" ? (
        <div className="overflow-x-auto p-0.5 pb-2">
          <div
            className="grid gap-2"
            style={{
              gridTemplateColumns: `104px repeat(${Math.max(columns.length, 1)}, minmax(236px, 1fr))`,
            }}
          >
            <span className="self-end text-xs text-muted-foreground">Room</span>
            {columns.map((slot) => {
              const cells = venue.cells.filter((c) => c.timeslotId === slot.id);
              const filled = cells.filter((c) => isAllocated(c, data.panelSize)).length;
              return (
                <div key={slot.id} className="flex items-baseline justify-between px-1">
                  <h2 className="m-0 text-sm font-semibold">{timeOf(data, slot.id)}</h2>
                  <span className="text-xs text-muted-foreground">
                    {filled === cells.length ? "All allocated" : `${cells.length - filled} unallocated`}
                  </span>
                </div>
              );
            })}
            {rows.map((row) => {
              const timed = row.cells.filter((c) => c.timeslotId);
              if (timed.length === 0) return null;
              const ticked = timed.filter((c) => picked.has(c.debateId)).length;
              return (
                <React.Fragment key={row.roomId ?? "none"}>
                  <Checkbox
                    className="self-start pt-2.5!"
                    checked={ticked === timed.length}
                    indeterminate={ticked > 0 && ticked < timed.length}
                    aria-label={`Select every timeslot in room ${row.label}`}
                    onChange={(e) => setMany(timed, e.target.checked)}
                  >
                    <span className="text-[13px] font-semibold">{row.label}</span>
                  </Checkbox>
                  {columns.map((slot) => {
                    const cells = row.cells.filter((c) => c.timeslotId === slot.id);
                    return (
                      <div key={slot.id} className="flex flex-col gap-2">
                        {cells.map(card)}
                        {cells.length === 0 && !filtering ? (
                          <span className="p-2.5 text-xs text-muted-foreground">No debate</span>
                        ) : null}
                      </div>
                    );
                  })}
                </React.Fragment>
              );
            })}
          </div>
          {withoutTime.length > 0 ? (
            <section className="mt-4 space-y-2">
              <h2 className="m-0 text-sm font-semibold">No timeslot</h2>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{withoutTime.map(card)}</div>
            </section>
          ) : null}
        </div>
      ) : (
        <div className="space-y-2">
          {listed.map((cell) => (
            <div
              key={cell.debateId}
              className="grid items-start gap-x-4 gap-y-1 sm:grid-cols-[84px_84px_minmax(0,1fr)]"
            >
              <span className="pt-2.5 text-[13px] font-semibold">
                {timeOf(data, cell.timeslotId)}
              </span>
              <span className="pt-2.5 text-[13px] font-medium">{cell.roomLabel}</span>
              {card(cell)}
            </div>
          ))}
        </div>
      )}

      {selectedCells.length > 0 ? (
        <div
          role="region"
          aria-label="Selected debates"
          className="sticky bottom-4 z-20 mx-auto flex w-fit max-w-full flex-wrap items-center gap-2 rounded-xl bg-foreground py-2 ps-4 pe-2 text-white"
        >
          <span className="me-1 text-sm">
            <strong>{selectedCells.length}</strong> debate{selectedCells.length === 1 ? "" : "s"}
          </span>
          {pairs ? (
            <Button icon={<SwapOutlined />} onClick={() => commit(swapPanels(data, pairs))}>
              Swap adjudicators
            </Button>
          ) : onePerSlot ? (
            <Button
              type="primary"
              onClick={() =>
                setTarget({ debateIds: selectedCells.map((c) => c.debateId), role: "chair" })
              }
            >
              Choose one adjudicator
            </Button>
          ) : null}
          <Button
            disabled={selectedCells.every((c) => c.seats.length === 0)}
            onClick={() => commit(clearPanels(data, selectedCells.map((c) => c.debateId)))}
          >
            Remove adjudicators
          </Button>
          <Button
            type="text"
            icon={<CloseOutlined />}
            aria-label="Clear selection"
            title="Clear selection"
            className="text-white! hover:bg-white/15!"
            onClick={() => setPicked(new Set())}
          />
          {!pairs && !onePerSlot ? (
            <span className="basis-full pb-1 text-xs">
              One person can only judge one debate per timeslot. Tick one in each, or two in each to
              swap them.
            </span>
          ) : null}
        </div>
      ) : null}

      <AdjudicatorDrawer
        target={target}
        data={data}
        venue={venue}
        canOverride={isAdmin}
        onTarget={setTarget}
        onClose={() => setTarget(null)}
        onApply={(changes) => commit(changes)}
        onRemove={(debateId, adjudicatorId) =>
          commit(removeSeats(data, [{ debateId, adjudicatorId }]))
        }
        onRole={(debateId, adjudicatorId, role) =>
          commit(placeAdjudicator(data, adjudicatorId, [{ debateId, role }]))
        }
      />
    </div>
  );
}
