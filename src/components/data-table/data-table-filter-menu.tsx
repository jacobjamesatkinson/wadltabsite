"use client";

import type { Column, ReactTable, RowData } from "@tanstack/react-table";
import { DeleteOutlined, FilterOutlined } from "@ant-design/icons";
import { Button, Input, InputNumber, Select } from "antd";
import { SortableRow, SortableRows } from "@/components/data-table/sortable-rows";
import { ToolbarPopover } from "@/components/data-table/toolbar-popover";
import type { DataTableFeatures } from "@/lib/data-table-features";
import type { ColumnFilterItem } from "@/lib/data-table-types";
import {
  coerceFilterValue,
  getDefaultFilter,
  getFilterOperators,
  getIsValuelessOperator,
  getSelectFilterValue,
  JOIN_OPERATORS,
} from "@/lib/data-table-utils";
import { generateId } from "@/lib/id";

type FilterUpdate = Partial<Omit<ColumnFilterItem, "filterId">>;

/** A column's declared options, or else the distinct values in its data. */
export function getColumnOptions<TData extends RowData>(column: Column<DataTableFeatures, TData>) {
  if (column.columnDef.meta?.options) {
    return column.columnDef.meta.options.map(({ label, value }) => ({ label, value }));
  }
  return [...column.getFacetedUniqueValues().keys()]
    .filter((value) => value != null && value !== "")
    .map(String)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((value) => ({ label: value, value }));
}

export function DataTableFilterMenu<TData extends RowData>({
  table,
}: {
  table: ReactTable<DataTableFeatures, TData, unknown>;
}) {
  const columns = table.getAllColumns().filter((column) => column.getCanFilter());

  return (
    <table.Subscribe
      selector={(state) => ({
        filters: table.getColumnFilterItems(),
        joinOperator: state.joinOperator,
      })}
    >
      {({ filters, joinOperator }) => (
        <ToolbarPopover
          label="Filter"
          icon={<FilterOutlined />}
          count={filters.length}
          shortcutKey="f"
          title={filters.length > 0 ? "Filters" : "No filters applied"}
          onRemoveKey={() => table.removeColumnFilter(filters.at(-1)!.filterId)}
        >
          <SortableRows
            ids={filters.map((filter) => filter.filterId)}
            onMove={(move) => table.setColumnFilters(move(filters))}
          >
            {filters.map((filter, index) => {
              const column = columns.find((column) => column.id === filter.id);
              if (!column) return null;
              const label = column.columnDef.meta?.label ?? column.id;
              const update = (updates: FilterUpdate) =>
                table.updateColumnFilter(filter.filterId, updates);
              const remove = () => table.removeColumnFilter(filter.filterId);

              return (
                <SortableRow
                  key={filter.filterId}
                  id={filter.filterId}
                  handleLabel={`Reorder ${label} filter`}
                  onRemove={remove}
                >
                  <div className="w-18 text-center text-muted-foreground">
                    {index === 0 ? (
                      "Where"
                    ) : index === 1 ? (
                      <Select
                        aria-label="Join filters with"
                        className="w-full"
                        value={joinOperator}
                        onChange={(value) => table.setJoinOperator(value)}
                        options={JOIN_OPERATORS.map((value) => ({ label: value, value }))}
                      />
                    ) : (
                      joinOperator
                    )}
                  </div>
                  <Select
                    aria-label="Filter field"
                    className="w-32"
                    popupMatchSelectWidth={false}
                    showSearch={{ optionFilterProp: "label" }}
                    value={column.id}
                    onChange={(id) => {
                      const next = columns.find((column) => column.id === id);
                      if (next) update(getDefaultFilter(next));
                    }}
                    options={columns.map((column) => ({
                      label: column.columnDef.meta?.label ?? column.id,
                      value: column.id,
                    }))}
                  />
                  <Select
                    aria-label={`${label} filter operator`}
                    className="w-36"
                    popupMatchSelectWidth={false}
                    value={filter.operator}
                    onChange={(operator) =>
                      update({
                        operator,
                        value: coerceFilterValue(operator, filter.value),
                      })
                    }
                    options={getFilterOperators(filter.variant)}
                  />
                  <div className="w-44">
                    <FilterValue filter={filter} column={column} label={label} onUpdate={update} />
                  </div>
                  <Button
                    icon={<DeleteOutlined />}
                    onClick={remove}
                    aria-label={`Remove ${label} filter`}
                  />
                </SortableRow>
              );
            })}
          </SortableRows>
          <div className="flex gap-2">
            <Button
              type="primary"
              disabled={columns.length === 0}
              onClick={() =>
                table.addColumnFilter({
                  ...getDefaultFilter(columns[0]!),
                  filterId: generateId({ length: 8 }),
                })
              }
            >
              Add filter
            </Button>
            {filters.length > 0 ? (
              <Button
                onClick={() => {
                  table.resetColumnFilters(true);
                  table.resetJoinOperator(true);
                }}
              >
                Reset filters
              </Button>
            ) : null}
          </div>
        </ToolbarPopover>
      )}
    </table.Subscribe>
  );
}

/** Editor for text, number and select filters — the only kinds any table declares. */
function FilterValue<TData extends RowData>({
  filter,
  column,
  label,
  onUpdate,
}: {
  filter: ColumnFilterItem;
  column: Column<DataTableFeatures, TData>;
  label: string;
  onUpdate: (updates: FilterUpdate) => void;
}) {
  if (getIsValuelessOperator(filter.operator)) return null;

  if (filter.variant === "select" || filter.variant === "multiSelect") {
    const multiple = filter.variant === "multiSelect";
    return (
      <Select<string | string[]>
        aria-label={`${label} filter value`}
        className="w-full"
        popupMatchSelectWidth={false}
        mode={multiple ? "multiple" : undefined}
        maxTagCount="responsive"
        showSearch={{ optionFilterProp: "label" }}
        placeholder={multiple ? "Select options…" : "Select an option…"}
        value={getSelectFilterValue(filter) || undefined}
        onChange={(value) => onUpdate({ value })}
        options={getColumnOptions(column)}
      />
    );
  }

  if (filter.operator === "isBetween") {
    const [min = "", max = ""] = Array.isArray(filter.value) ? filter.value : [];
    return (
      <div className="flex gap-2">
        <InputNumber
          stringMode
          className="w-full"
          aria-label={`${label} minimum value`}
          placeholder="Min"
          value={min || null}
          onChange={(value) => onUpdate({ value: [value ?? "", max] })}
        />
        <InputNumber
          stringMode
          className="w-full"
          aria-label={`${label} maximum value`}
          placeholder="Max"
          value={max || null}
          onChange={(value) => onUpdate({ value: [min, value ?? ""] })}
        />
      </div>
    );
  }

  return (
    <Input
      type={filter.variant === "text" ? "text" : "number"}
      aria-label={`${label} filter value`}
      placeholder={column.columnDef.meta?.placeholder ?? "Enter a value…"}
      value={typeof filter.value === "string" ? filter.value : ""}
      onChange={(event) => onUpdate({ value: event.target.value })}
    />
  );
}
