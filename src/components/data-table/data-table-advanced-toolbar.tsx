"use client";

import type { ReactTable, RowData } from "@tanstack/react-table";
import { DataTableFilterMenu } from "@/components/data-table/data-table-filter-menu";
import { DataTableSortMenu } from "@/components/data-table/data-table-sort-menu";
import { DataTableViewOptions } from "@/components/data-table/data-table-view-options";
import type { DataTableFeatures } from "@/lib/data-table-features";

/** Filter and sort builders plus the column picker. */
export function DataTableAdvancedToolbar<TData extends RowData>({
  table,
}: {
  table: ReactTable<DataTableFeatures, TData, unknown>;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <DataTableFilterMenu table={table} />
      <DataTableSortMenu table={table} />
      <div className="ms-auto">
        <DataTableViewOptions table={table} />
      </div>
    </div>
  );
}
