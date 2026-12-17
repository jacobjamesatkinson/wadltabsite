"use client";

import { Table } from "antd";

export type StaticColumn = {
  title: React.ReactNode;
  align?: "start" | "center" | "end";
  className?: string;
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
}: {
  columns: StaticColumn[];
  rows: { key: string; cells: React.ReactNode[] }[];
  ariaLabel: string;
  emptyText?: string;
}) {
  return (
    <Table
      bordered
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
}
