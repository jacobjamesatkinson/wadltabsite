"use client";

import { Alert } from "antd";
import type { ReactTable, RowData } from "@tanstack/react-table";
import { DeleteButton } from "@/components/delete-button";
import type { DataTableFeatures } from "@/lib/data-table-features";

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
        return (
          <Alert
            type="info"
            title={
              <span>
                {count} {entityLabel}
                {count === 1 ? "" : "s"} selected
              </span>
            }
            action={
              <DeleteButton
                label="Delete selected"
                confirmTitle={`Delete ${count} ${entityLabel}${count === 1 ? "" : "s"}?`}
                confirmDescription="This cannot be undone."
                onDelete={async () => {
                  await onDelete(ids);
                  table.setRowSelection({});
                }}
              />
            }
          />
        );
      }}
    </table.Subscribe>
  );
}
