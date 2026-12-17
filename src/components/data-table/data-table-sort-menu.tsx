"use client";

import { type ReactTable, type RowData, Subscribe } from "@tanstack/react-table";
import { DeleteOutlined, SortAscendingOutlined } from "@ant-design/icons";
import { Button, Select } from "antd";
import { SortableRow, SortableRows } from "@/components/data-table/sortable-rows";
import { ToolbarPopover } from "@/components/data-table/toolbar-popover";
import type { DataTableFeatures } from "@/lib/data-table-features";
import { SORT_ORDERS } from "@/lib/data-table-utils";

export function DataTableSortMenu<TData extends RowData>({
  table,
}: {
  table: ReactTable<DataTableFeatures, TData, unknown>;
}) {
  const options = table
    .getAllColumns()
    .filter((column) => column.getCanSort())
    .map((column) => ({
      label: column.columnDef.meta?.label ?? column.id,
      value: column.id,
    }));
  const reset = () => table.setSorting(table.initialState.sorting);

  return (
    <Subscribe source={table.atoms.sorting}>
      {(sorting) => {
        const unused = options.filter(
          (option) => !sorting.some((sort) => sort.id === option.value)
        );
        return (
          <ToolbarPopover
            label="Sort"
            icon={<SortAscendingOutlined />}
            count={sorting.length}
            shortcutKey="s"
            title={sorting.length > 0 ? "Sort by" : "No sorting applied"}
            onRemoveKey={reset}
          >
            <SortableRows
              ids={sorting.map((sort) => sort.id)}
              onMove={(move) => table.setSorting(move)}
            >
              {sorting.map((sort) => {
                const current = options.find((option) => option.value === sort.id);
                const label = current?.label ?? sort.id;
                const update = (updates: Partial<typeof sort>) =>
                  table.setSorting((prev) =>
                    prev.map((item) => (item.id === sort.id ? { ...item, ...updates } : item))
                  );
                const remove = () =>
                  table.setSorting((prev) => prev.filter((item) => item.id !== sort.id));

                return (
                  <SortableRow
                    key={sort.id}
                    id={sort.id}
                    handleLabel={`Reorder ${label} sort`}
                    onRemove={remove}
                  >
                    <Select
                      aria-label="Sort field"
                      className="w-44"
                      popupMatchSelectWidth={false}
                      showSearch={{ optionFilterProp: "label" }}
                      value={sort.id}
                      onChange={(id) => update({ id })}
                      options={current ? [current, ...unused] : unused}
                    />
                    <Select
                      aria-label={`${label} sort direction`}
                      className="w-24"
                      value={sort.desc ? "desc" : "asc"}
                      onChange={(value) => update({ desc: value === "desc" })}
                      options={[...SORT_ORDERS]}
                    />
                    <Button
                      icon={<DeleteOutlined />}
                      onClick={remove}
                      aria-label={`Remove ${label} sort`}
                    />
                  </SortableRow>
                );
              })}
            </SortableRows>
            <div className="flex gap-2">
              <Button
                type="primary"
                disabled={unused.length === 0}
                onClick={() =>
                  table.setSorting((prev) => [...prev, { id: unused[0]!.value, desc: false }])
                }
              >
                Add sort
              </Button>
              {sorting.length > 0 ? <Button onClick={reset}>Reset sorting</Button> : null}
            </div>
          </ToolbarPopover>
        );
      }}
    </Subscribe>
  );
}
