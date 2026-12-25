"use client";

import * as React from "react";
import { Button, Popover, Tag } from "antd";
import { getIsEditableTarget } from "@/lib/data-table-utils";

/** Toolbar button with a count that opens a panel. Ctrl/Cmd+Shift+key toggles it. */
export function ToolbarPopover({
  label,
  icon,
  count,
  shortcutKey,
  title,
  onRemoveKey,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  count: number;
  shortcutKey: string;
  title: string;
  /** Called when Backspace or Delete is pressed on the button. */
  onRemoveKey: () => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (
        getIsEditableTarget(event.target) ||
        event.key.toLowerCase() !== shortcutKey ||
        !(event.ctrlKey || event.metaKey) ||
        !event.shiftKey
      ) {
        return;
      }
      event.preventDefault();
      setOpen((open) => !open);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [shortcutKey]);

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger="click"
      placement="bottomLeft"
      title={title}
      content={
        <div className="flex max-w-[calc(100vw-3rem)] flex-col gap-3 sm:min-w-95">{children}</div>
      }
    >
      <Button
        icon={icon}
        aria-expanded={open}
        onKeyDown={(event) => {
          if (count === 0) return;
          if (event.key !== "Backspace" && event.key !== "Delete") return;
          event.preventDefault();
          onRemoveKey();
        }}
      >
        {label}
        {count > 0 ? <Tag className="me-0! bg-white!">{count}</Tag> : null}
      </Button>
    </Popover>
  );
}
