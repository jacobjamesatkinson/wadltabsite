"use client";

import * as React from "react";
import type { ColumnDef, RowData, SortingState } from "@tanstack/react-table";
import { BulkDeleteBar } from "@/components/data-table/bulk-delete-bar";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableAdvancedToolbar } from "@/components/data-table/data-table-advanced-toolbar";
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar";
import { useDataTable } from "@/hooks/use-data-table";
import type { DataTableFeatures } from "@/lib/data-table-features";
import type { FilterVariant } from "@/lib/data-table-types";

export type EntityColumn<TData extends RowData> = {
  id: string;
  accessorKey: keyof TData & string;
  label: string;
  /** Shown in the column header. Defaults to the label. */
  header?: string | React.ReactElement;
  /** Fixed column width in pixels. */
  width?: number;
  variant?: FilterVariant;
  placeholder?: string;
  cell?: (row: TData) => React.ReactNode;
  enableColumnFilter?: boolean;
  /** Defaults to alphanumeric for text columns so "2" sorts before "10". */
  sortFn?: "alphanumeric" | "text" | "datetime";
  /** Custom row compare; takes precedence over sortFn when set. */
  compare?: (a: TData, b: TData) => number;
};

export function EntityDataTable<TData extends { id: string }>({
  data,
  columns: columnConfigs,
  ariaLabel,
  pageSize = Number.MAX_SAFE_INTEGER,
  trailingColumn,
  enableRowSelection = false,
  bulkDelete,
  initialSorting,
  initialColumnVisibility,
  toolbar = "advanced",
}: {
  data: TData[];
  columns: EntityColumn<TData>[];
  ariaLabel: string;
  pageSize?: number;
  trailingColumn?: ColumnDef<DataTableFeatures, TData>;
  enableRowSelection?: boolean;
  bulkDelete?: {
    entityLabel: string;
    onDelete: (ids: string[]) => Promise<void>;
  };
  initialSorting?: SortingState;
  initialColumnVisibility?: Record<string, boolean>;
  /** `inline` matches the public draw filters. `advanced` keeps the Filter menu. */
  toolbar?: "advanced" | "inline";
}) {
  const columns = React.useMemo<ColumnDef<DataTableFeatures, TData>[]>(() => {
    const defs: ColumnDef<DataTableFeatures, TData>[] = [];

    for (const col of columnConfigs) {
      const variant = col.variant ?? "text";
      defs.push({
        id: col.id,
        accessorKey: col.accessorKey,
        header: () => col.header ?? col.label,
        cell: ({ row }) =>
          col.cell ? col.cell(row.original) : String(row.getValue(col.id) ?? "—"),
        meta: {
          label: col.label,
          variant,
          width: col.width,
          placeholder: col.placeholder,
        },
        enableColumnFilter: col.enableColumnFilter ?? true,
        // Prefer natural order for labels like "CCGS 2" before "CCGS 10".
        ...(col.compare
          ? {
              sortFn: (rowA: { original: TData }, rowB: { original: TData }) =>
                col.compare!(rowA.original, rowB.original),
            }
          : col.sortFn
            ? { sortFn: col.sortFn }
            : variant === "number"
              ? {}
              : { sortFn: "alphanumeric" as const }),
      });
    }

    if (trailingColumn) defs.push(trailingColumn);
    return defs;
  }, [columnConfigs, trailingColumn]);

  const { table } = useDataTable({
    mode: "client",
    data,
    columns,
    getRowId: (row) => row.id,
    enableRowSelection,
    initialState: {
      pagination: { pageIndex: 0, pageSize },
      sorting: initialSorting,
      columnVisibility: initialColumnVisibility,
    },
  });

  return (
    <DataTable
      table={table}
      aria-label={ariaLabel}
      selectable={enableRowSelection}
      actionBar={
        enableRowSelection && bulkDelete ? (
          <BulkDeleteBar
            table={table}
            entityLabel={bulkDelete.entityLabel}
            onDelete={bulkDelete.onDelete}
          />
        ) : undefined
      }
    >
      {toolbar === "inline" ? (
        <DataTableToolbar table={table} />
      ) : (
        <DataTableAdvancedToolbar table={table} />
      )}
    </DataTable>
  );
}
