"use client";

import { Table } from "antd";

export type StaticColumn = {
  title: React.ReactNode;
  align?: "start" | "center" | "end";
  className?: string;
  width?: number;
};

/**
 * Ant Design table for server components: cells arrive already rendered, because
 * column `render` functions cannot cross the server/client boundary.
 */
export function StaticTable({
  columns,
  rows,
  ariaLabel,
  emptyText = "No results.",
  bare = false,
  className,
}: {
  columns: StaticColumn[];
  rows: { key: string; cells: React.ReactNode[] }[];
  ariaLabel: string;
  emptyText?: string;
  /** Leave out the white card, for a table already inside one. */
  bare?: boolean;
  className?: string;
}) {
  const table = (
    <Table
      className={className}
      size="medium"
      aria-label={ariaLabel}
      pagination={false}
      scroll={{ x: "max-content" }}
      locale={{ emptyText }}
      dataSource={rows}
      columns={columns.map((column, i) => ({
        ...column,
        key: i,
        render: (_, row) => <>{row.cells[i]}</>,
      }))}
    />
  );
  return bare ? table : <div className="min-w-0 rounded-lg bg-white p-4">{table}</div>;
}
