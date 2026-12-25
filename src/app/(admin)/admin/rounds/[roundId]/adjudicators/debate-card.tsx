"use client";

import {
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  PlusOutlined,
  UserAddOutlined,
} from "@ant-design/icons";
import { Button, Checkbox } from "antd";
import Link from "next/link";
import * as React from "react";
import { PersonAvatar } from "@/components/person-avatar";
import type { AllocationAdjudicator, AllocationCell, AllocationSeat } from "@/lib/adjudicators/load";
import { ROLE_LABELS, type AdjRole } from "@/lib/adjudicators/roles";
import { hasChair, judgeCount, type RoomNotes, type SeatRef } from "@/lib/adjudicators/rules";
import { cn } from "@/lib/utils";

const DRAG_TYPE = "application/x-wadl-seat";

/** What a card needs from the screen around it. */
export type CardActions = {
  panelSize: number;
  adjudicators: Map<string, AllocationAdjudicator>;
  /** Link team names to the debate's record page. */
  linkRecords: boolean;
  /** Debates the drawer is choosing for. */
  choosingFor: ReadonlySet<string>;
  selected: ReadonlySet<string>;
  onSelect: (cell: AllocationCell, checked: boolean, range: boolean) => void;
  onAdd: (cell: AllocationCell, role: AdjRole) => void;
  onOpenSeat: (cell: AllocationCell, seat: AllocationSeat) => void;
  onDropOnSeat: (from: SeatRef, to: SeatRef) => void;
  onDropOnDebate: (from: SeatRef, debateId: string) => void;
};

function readDrag(e: React.DragEvent): SeatRef | null {
  try {
    return JSON.parse(e.dataTransfer.getData(DRAG_TYPE)) as SeatRef;
  } catch {
    return null;
  }
}

/** Highlights while a person is dragged over, and reports who was dropped. */
function useDropTarget(onDrop: (from: SeatRef) => void) {
  const [over, setOver] = React.useState(false);
  return {
    over,
    props: {
      onDragOver: (e: React.DragEvent) => {
        if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = "move";
        setOver(true);
      },
      onDragLeave: (e: React.DragEvent) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      },
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setOver(false);
        const from = readDrag(e);
        if (from) onDrop(from);
      },
    },
  };
}

export function DebateCard({
  cell,
  notes,
  roomRank,
  time,
  actions,
}: {
  cell: AllocationCell;
  notes: RoomNotes;
  roomRank: number | null;
  time: string;
  actions: CardActions;
}) {
  const drop = useDropTarget((from) => actions.onDropOnDebate(from, cell.debateId));
  const checked = actions.selected.has(cell.debateId);
  const choosing = actions.choosingFor.has(cell.debateId);
  const teams = `${cell.affirmative ?? "No team"} v ${cell.negative ?? "No team"}`;
  const where = `room ${cell.roomLabel}, ${time}`;
  const missingPanellists = hasChair(cell) ? Math.max(0, actions.panelSize - judgeCount(cell)) : 0;
  const details = [
    cell.division,
    roomRank == null ? null : `room rk ${roomRank}`,
  ].filter(Boolean);

  return (
    <article
      aria-label={`${teams}, ${where}`}
      {...drop.props}
      className={cn(
        "flex min-h-[92px] flex-col gap-1.5 rounded-lg bg-white p-2.5 outline-2 outline-transparent transition-[outline-color]",
        checked && "bg-accent",
        (choosing || drop.over) && "outline-foreground"
      )}
    >
      <div className="flex items-start gap-2">
        <Checkbox
          checked={checked}
          aria-label={`Select ${teams}, ${where}`}
          onChange={(e) =>
            actions.onSelect(cell, e.target.checked, (e.nativeEvent as MouseEvent).shiftKey === true)
          }
        />
        <div className="min-w-0 flex-1 leading-[18px]">
          <p className="m-0 text-[13px] font-medium" title={teams}>
            {actions.linkRecords ? (
              <Link
                href={`/admin/debates/${cell.debateId}`}
                draggable={false}
                className="line-clamp-2 text-inherit! no-underline! hover:underline!"
              >
                {teams}
              </Link>
            ) : (
              <span className="line-clamp-2">{teams}</span>
            )}
          </p>
          {details.length > 0 ? (
            <p className="m-0 text-xs text-muted-foreground">
              {details.join(", ").replace(/^t/, "T")}
            </p>
          ) : null}
        </div>
        <Button
          type="text"
          size="small"
          icon={<UserAddOutlined />}
          aria-label={`Add someone to ${teams}`}
          title="Add a panellist, trainee or shadower"
          onClick={() => actions.onAdd(cell, hasChair(cell) ? "panellist" : "chair")}
        />
      </div>

      <div className="flex items-center gap-1.5">
        <div className="min-w-0 flex-1">
          {!hasChair(cell) ? (
            <EmptySeat role="chair" onClick={() => actions.onAdd(cell, "chair")} />
          ) : (
            cell.seats
              .filter((seat) => seat.role === "chair")
              .map((seat) => (
                <SeatButton key={seat.adjudicatorId} cell={cell} seat={seat} actions={actions} />
              ))
          )}
        </div>
        {cell.seats.some((seat) => seat.role !== "chair") || missingPanellists > 0 ? (
          <div className="flex shrink-0 items-center gap-1">
            {cell.seats
              .filter((seat) => seat.role !== "chair")
              .map((seat) => (
                <SeatButton
                  key={seat.adjudicatorId}
                  cell={cell}
                  seat={seat}
                  actions={actions}
                  profileOnly
                />
              ))}
            {Array.from({ length: missingPanellists }, (_, i) => (
              <button
                key={i}
                type="button"
                aria-label="Add panellist"
                title="Add panellist"
                onClick={() => actions.onAdd(cell, "panellist")}
                className="flex size-8 cursor-pointer items-center justify-center rounded-full border border-dashed border-[#b8b8b8] text-muted-foreground transition-colors hover:border-foreground hover:bg-primary hover:text-foreground"
              >
                <PlusOutlined className="text-xs" />
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {notes.problems.map((text) => (
        <p key={text} className="m-0 flex items-start gap-1.5 text-xs leading-4 text-destructive">
          <ExclamationCircleOutlined className="mt-0.5 shrink-0" />
          {text}
        </p>
      ))}
      {notes.accepted.map((text) => (
        <p key={text} className="m-0 flex items-start gap-1.5 text-xs leading-4 text-muted-foreground">
          <CheckCircleOutlined className="mt-0.5 shrink-0" />
          {text}, accepted by an admin
        </p>
      ))}
    </article>
  );
}

function EmptySeat({ role, onClick }: { role: AdjRole; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-8 w-full cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#b8b8b8] px-2 text-[13px] text-muted-foreground transition-colors hover:border-foreground hover:bg-primary hover:text-foreground"
    >
      <PlusOutlined className="text-xs" />
      Add {ROLE_LABELS[role].toLowerCase()}
    </button>
  );
}

function SeatButton({
  cell,
  seat,
  actions,
  profileOnly = false,
}: {
  cell: AllocationCell;
  seat: AllocationSeat;
  actions: CardActions;
  /** Panellists sit beside the chair as a profile photo, with the name on hover. */
  profileOnly?: boolean;
}) {
  const ref: SeatRef = { debateId: cell.debateId, adjudicatorId: seat.adjudicatorId };
  const drop = useDropTarget((from) => actions.onDropOnSeat(from, ref));
  const adj = actions.adjudicators.get(seat.adjudicatorId);
  const role = ROLE_LABELS[seat.role].toLowerCase();
  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_TYPE, JSON.stringify(ref));
        e.dataTransfer.effectAllowed = "move";
      }}
      {...drop.props}
      onClick={() => actions.onOpenSeat(cell, seat)}
      aria-label={`Change ${seat.name}, ${role}`}
      title={profileOnly ? `${seat.name}, ${role}` : undefined}
      className={cn(
        "flex min-w-0 cursor-grab items-center outline-2 outline-transparent transition-colors active:cursor-grabbing",
        profileOnly
          ? "size-8 justify-center rounded-full hover:bg-subtle"
          : "h-9 w-full gap-2 rounded-lg bg-muted px-1.5 text-left hover:bg-subtle",
        drop.over && "bg-primary! outline-foreground"
      )}
    >
      <PersonAvatar name={seat.name} photoUrl={adj?.photoUrl} size={26} />
      {profileOnly ? null : (
        <>
          <span className="min-w-0 truncate text-[13px] font-semibold">{seat.name}</span>
          {adj?.rating != null ? (
            <span
              className="ml-auto shrink-0 text-xs font-medium tabular-nums"
              title={`Rated ${adj.rating} out of 100`}
            >
              {adj.rating}
            </span>
          ) : null}
        </>
      )}
    </button>
  );
}
