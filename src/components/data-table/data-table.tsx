"use client";

import { FlexRender, type ReactTable, type Row, type RowData } from "@tanstack/react-table";
import { Grid, Pagination, Table, type TableProps } from "antd";
import type { DataTableFeatures } from "@/lib/data-table-features";
import { getVisibleSelectedRows } from "@/lib/data-table-utils";

const PAGE_SIZE_OPTIONS = [
  ...[10, 20, 30, 40, 50].map((value) => ({ label: `${value} / page`, value })),
  { label: "All rows", value: Number.MAX_SAFE_INTEGER },
];

/**
 * Renders a TanStack table with Ant Design. TanStack owns filtering, sorting, paging
 * and selection (and their URL state); Ant Design only displays the result.
 */
export function DataTable<TData extends RowData>({
  table,
  actionBar,
  pagination = true,
  selectable = false,
  children,
  "aria-label": ariaLabel,
}: {
  table: ReactTable<DataTableFeatures, TData, unknown>;
  actionBar?: React.ReactNode;
  /** Set false to hide pagination (e.g. show all rows). */
  pagination?: boolean;
  selectable?: boolean;
  /** Toolbar shown above the table. */
  children?: React.ReactNode;
  "aria-label": string;
}) {
  const { md } = Grid.useBreakpoint();
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-lg bg-white p-4">
      {children}
      <table.Subscribe
        selector={(state) => ({
          columnVisibility: state.columnVisibility,
          rowSelection: state.rowSelection,
          sorting: state.sorting,
        })}
      >
        {({ rowSelection, sorting }) => {
          const headers = table.getFlatHeaders();
          const sized = headers.some((header) => header.column.columnDef.meta?.width);
          return (
            <Table<Row<DataTableFeatures, TData>>
              size="medium"
              aria-label={ariaLabel}
              rowKey="id"
              tableLayout={sized ? "fixed" : undefined}
              scroll={{ x: "max-content" }}
              pagination={false}
              locale={{ emptyText: "No results." }}
              dataSource={table.getRowModel().rows}
              columns={headers.map((header) => {
                const { column } = header;
                const sort = sorting.find((item) => item.id === column.id);
                return {
                  key: column.id,
                  title: <FlexRender header={header} />,
                  width: column.columnDef.meta?.width,
                  align: column.id === "actions" ? ("end" as const) : undefined,
                  // Keep row buttons in view while a wide table scrolls; phones are too narrow for it.
                  fixed: md && column.id === "actions" ? "end" : undefined,
                  // `multiple` keeps existing sorts when another header is clicked.
                  sorter: column.getCanSort() ? { multiple: 1 } : undefined,
                  sortOrder: sort ? (sort.desc ? "descend" : "ascend") : null,
                  render: (_, row) => {
                    const cell = row.getVisibleCells().find((cell) => cell.column.id === column.id);
                    return cell ? <FlexRender cell={cell} /> : null;
                  },
                };
              })}
              onChange={(_pagination, _filters, sorter) => {
                const next = new Map(
                  (Array.isArray(sorter) ? sorter : [sorter])
                    .filter((item) => item.order)
                    .map((item) => [String(item.columnKey), item.order === "descend"])
                );
                table.setSorting((prev) => {
                  const kept = prev.filter((item) => next.has(item.id)).map((item) => item.id);
                  const added = [...next.keys()].filter((id) => !kept.includes(id));
                  return [...kept, ...added].map((id) => ({ id, desc: next.get(id)! }));
                });
              }}
              rowSelection={selectable ? getRowSelection(table, rowSelection) : undefined}
            />
          );
        }}
      </table.Subscribe>
      {pagination ? <TablePagination table={table} selectable={selectable} /> : null}
      {actionBar ? (
        <table.Subscribe selector={() => getVisibleSelectedRows(table).length > 0}>
          {(hasVisibleSelection) => (hasVisibleSelection ? actionBar : null)}
        </table.Subscribe>
      ) : null}
    </div>
  );
}

function getRowSelection<TData extends RowData>(
  table: ReactTable<DataTableFeatures, TData, unknown>,
  selection: Record<string, boolean | undefined>
): TableProps<Row<DataTableFeatures, TData>>["rowSelection"] {
  return {
    selectedRowKeys: Object.keys(selection).filter((id) => selection[id]),
    // Rows hidden by a filter or page stay selected.
    preserveSelectedRowKeys: true,
    onChange: (keys) =>
      table.setRowSelection(Object.fromEntries(keys.map((key) => [String(key), true]))),
    getCheckboxProps: () => ({ "aria-label": "Select row" }),
  };
}

function TablePagination<TData extends RowData>({
  table,
  selectable,
}: {
  table: ReactTable<DataTableFeatures, TData, unknown>;
  selectable: boolean;
}) {
  return (
    <table.Subscribe
      selector={(state) => ({
        pagination: state.pagination,
        selected: table.getSelectedRowIds().length,
        visibleSelected: getVisibleSelectedRows(table).length,
      })}
    >
      {({ pagination, selected, visibleSelected }) => (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span role="status" className="text-sm text-muted-foreground">
            {selectable && selected > visibleSelected
              ? `${selected - visibleSelected} selected ${
                  selected - visibleSelected === 1 ? "row is" : "rows are"
                } hidden by the current page or filter.`
              : null}
          </span>
          <Pagination
            size="small"
            current={pagination.pageIndex + 1}
            pageSize={pagination.pageSize}
            total={table.getPrePaginatedRowModel().rows.length}
            showSizeChanger={{ options: PAGE_SIZE_OPTIONS, "aria-label": "Rows per page" }}
            onChange={(page, pageSize) =>
              table.setPagination({
                pageIndex: pageSize === pagination.pageSize ? page - 1 : 0,
                pageSize,
              })
            }
          />
        </div>
      )}
    </table.Subscribe>
  );
}
