"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { HolderOutlined } from "@ant-design/icons";
import { Button } from "antd";

/** Vertical list whose rows can be reordered by dragging their handle. */
export function SortableRows({
  ids,
  onMove,
  children,
}: {
  ids: string[];
  onMove: (move: <T>(items: T[]) => T[]) => void;
  children: React.ReactNode;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis]}
      onDragEnd={({ active, over }) => {
        if (!over || active.id === over.id) return;
        const from = ids.indexOf(String(active.id));
        const to = ids.indexOf(String(over.id));
        onMove((items) => arrayMove(items, from, to));
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div role="list" className="flex max-h-75 flex-col gap-2 overflow-y-auto">
          {children}
        </div>
      </SortableContext>
    </DndContext>
  );
}

export function SortableRow({
  id,
  handleLabel,
  onRemove,
  children,
}: {
  id: string;
  handleLabel: string;
  /** Called when Backspace or Delete is pressed on one of the row's buttons. */
  onRemove: () => void;
  children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition } =
    useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      role="listitem"
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className="flex flex-wrap items-center gap-2"
      onKeyDown={(event) => {
        if (!(event.target instanceof HTMLButtonElement)) return;
        if (event.key !== "Backspace" && event.key !== "Delete") return;
        event.preventDefault();
        onRemove();
      }}
    >
      {children}
      <Button
        ref={setActivatorNodeRef}
        icon={<HolderOutlined />}
        className="cursor-grab! touch-none"
        {...attributes}
        {...listeners}
        aria-label={handleLabel}
      />
    </div>
  );
}
