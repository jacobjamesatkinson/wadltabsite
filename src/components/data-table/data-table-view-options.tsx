"use client";

import { type ReactTable, type RowData, Subscribe } from "@tanstack/react-table";
import { SettingOutlined } from "@ant-design/icons";
import { Button, Checkbox, Popover } from "antd";
import type { DataTableFeatures } from "@/lib/data-table-features";

export function DataTableViewOptions<TData extends RowData>({
  table,
}: {
  table: ReactTable<DataTableFeatures, TData, unknown>;
}) {
  const columns = table
    .getAllColumns()
    .filter((column) => column.accessorFn !== undefined && column.getCanHide());

  return (
    <Popover
      trigger="click"
      placement="bottomRight"
      title="Columns"
      content={
        <Subscribe source={table.atoms.columnVisibility}>
          {(visibility) => (
            <div className="flex max-h-80 flex-col gap-1 overflow-y-auto">
              {columns.map((column) => (
                <Checkbox
                  key={column.id}
                  checked={visibility[column.id] !== false}
                  onChange={(event) => column.toggleVisibility(event.target.checked)}
                >
                  {column.columnDef.meta?.label ?? column.id}
                </Checkbox>
              ))}
            </div>
          )}
        </Subscribe>
      }
    >
      <Button icon={<SettingOutlined />} aria-label="View columns">
        View
      </Button>
    </Popover>
  );
}
