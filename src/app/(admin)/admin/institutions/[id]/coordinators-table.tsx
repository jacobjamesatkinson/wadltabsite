"use client";

import { Tag } from "antd";
import { EntityDataTable } from "@/components/data-table/entity-data-table";

export type CoordinatorRow = {
  id: string;
  name: string;
  email: string;
  status: string;
  permission: string;
};

export function CoordinatorsTable({ rows }: { rows: CoordinatorRow[] }) {
  return (
    <EntityDataTable
      data={rows}
      ariaLabel="Institution coordinators"
      columns={[
        { id: "name", accessorKey: "name", label: "Name" },
        { id: "email", accessorKey: "email", label: "Email" },
        {
          id: "status",
          accessorKey: "status",
          label: "Status",
          variant: "select",
          cell: (row) => (
            <Tag color={row.status === "active" ? "success" : "default"}>{row.status}</Tag>
          ),
        },
        {
          id: "permission",
          accessorKey: "permission",
          label: "Permission",
          variant: "text",
        },
      ]}
    />
  );
}
