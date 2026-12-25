"use client";

import { CloseOutlined } from "@ant-design/icons";
import type { ReactTable, RowData } from "@tanstack/react-table";
import { Button } from "antd";
import { DeleteButton } from "@/components/delete-button";
import type { DataTableFeatures } from "@/lib/data-table-features";

/** Bar that stays at the bottom of the window while rows are selected. */
export function BulkDeleteBar<TData extends RowData>({
  table,
  entityLabel,
  onDelete,
}: {
  table: ReactTable<DataTableFeatures, TData, unknown>;
  entityLabel: string;
  onDelete: (ids: string[]) => Promise<void>;
}) {
  return (
    <table.Subscribe
      selector={(state) =>
        Object.entries(state.rowSelection)
          .filter(([, selected]) => selected)
          .map(([id]) => id)
      }
    >
      {(ids) => {
        const count = ids.length;
        if (count === 0) return null;
        const noun = `${entityLabel}${count === 1 ? "" : "s"}`;
        return (
          <div
            role="region"
            aria-label="Selected rows"
            className="sticky bottom-4 z-20 flex max-w-full items-center gap-3 self-center rounded-lg bg-foreground py-2 ps-4 pe-2 text-white"
          >
            <span className="text-sm whitespace-nowrap">
              <strong>{count}</strong> {noun} selected
            </span>
            <DeleteButton
              label="Delete"
              confirmTitle={`Delete ${count} ${noun}?`}
              confirmDescription="This cannot be undone."
              onDelete={async () => {
                await onDelete(ids);
                table.setRowSelection({});
              }}
            />
            <Button
              type="text"
              size="small"
              icon={<CloseOutlined />}
              aria-label="Clear selection"
              title="Clear selection"
              className="text-white! hover:bg-white/15!"
              onClick={() => table.setRowSelection({})}
            />
          </div>
        );
      }}
    </table.Subscribe>
  );
}
