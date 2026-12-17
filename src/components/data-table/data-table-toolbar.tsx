"use client";

import { type Column, type ReactTable, type RowData, Subscribe } from "@tanstack/react-table";
import { CloseOutlined } from "@ant-design/icons";
import { Button, Input, Select } from "antd";
import { getColumnOptions } from "@/components/data-table/data-table-filter-menu";
import { DataTableViewOptions } from "@/components/data-table/data-table-view-options";
import type { DataTableFeatures } from "@/lib/data-table-features";

/** One inline control per filterable column, plus the column picker. */
export function DataTableToolbar<TData extends RowData>({
  table,
}: {
  table: ReactTable<DataTableFeatures, TData, unknown>;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Subscribe source={table.atoms.columnFilters}>
        {(filters) => (
          <>
            {table
              .getAllColumns()
              .filter((column) => column.getCanFilter())
              .map((column) => (
                <ToolbarFilter key={column.id} column={column} />
              ))}
            {filters.length > 0 ? (
              <Button
                type="dashed"
                icon={<CloseOutlined />}
                aria-label="Reset filters"
                onClick={() => {
                  table.resetColumnFilters(true);
                  table.resetJoinOperator(true);
                }}
              >
                Reset
              </Button>
            ) : null}
          </>
        )}
      </Subscribe>
      <div className="ms-auto">
        <DataTableViewOptions table={table} />
      </div>
    </div>
  );
}

function ToolbarFilter<TData extends RowData>({
  column,
}: {
  column: Column<DataTableFeatures, TData>;
}) {
  const meta = column.columnDef.meta;
  const label = meta?.label ?? column.id;
  const value = column.getFilterValue();

  if (meta?.variant === "select" || meta?.variant === "multiSelect") {
    const selected = Array.isArray(value) ? value.map(String) : [];
    const multiple = meta.variant === "multiSelect";
    return (
      <Select<string | string[]>
        allowClear
        aria-label={`Filter by ${label}`}
        className="min-w-36 max-sm:w-full"
        popupMatchSelectWidth={false}
        mode={multiple ? "multiple" : undefined}
        maxTagCount={1}
        showSearch={{ optionFilterProp: "label" }}
        placeholder={label}
        value={multiple ? selected : selected[0]}
        onChange={(next) => {
          const values = Array.isArray(next) ? next : next ? [next] : [];
          column.setFilterValue(values.length > 0 ? values : undefined);
        }}
        options={getColumnOptions(column)}
      />
    );
  }

  return (
    <Input
      allowClear
      aria-label={`Filter by ${label}`}
      type={meta?.variant === "number" ? "number" : "text"}
      className="w-full! sm:w-52!"
      placeholder={meta?.placeholder ?? label}
      value={value == null ? "" : String(value)}
      onChange={(event) => column.setFilterValue(event.target.value || undefined)}
    />
  );
}
