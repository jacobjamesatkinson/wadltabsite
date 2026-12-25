"use client";

import { EditOutlined } from "@ant-design/icons";
import type { ColumnDef, RowData } from "@tanstack/react-table";
import { Button, type ButtonProps } from "antd";
import type { DataTableFeatures } from "@/lib/data-table-features";

/** Icon button for a table row. `label` names it for screen readers and on hover. */
export function RowIconButton({ label, ...props }: ButtonProps & { label: string }) {
  return <Button type="text" aria-label={label} title={label} {...props} />;
}

export function EditIconButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <RowIconButton label={label} icon={<EditOutlined />} onClick={onClick} />;
}

export function RowActions({ children }: { children: React.ReactNode }) {
  return <div className="flex items-center justify-end gap-1">{children}</div>;
}

/** Last column of a table, holding the buttons that act on one row. */
export function actionsColumn<TData extends RowData>(
  render: (row: TData) => React.ReactNode
): ColumnDef<DataTableFeatures, TData> {
  return {
    id: "actions",
    header: "Actions",
    cell: ({ row }) => <RowActions>{render(row.original)}</RowActions>,
    enableSorting: false,
    enableColumnFilter: false,
  };
}
