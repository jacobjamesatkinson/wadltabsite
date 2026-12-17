"use client";

import { Tag } from "antd";
import type { ColumnDef } from "@tanstack/react-table";
import { deleteAccount } from "@/app/actions/accounts";
import { DeleteButton } from "@/components/delete-button";
import { EntityDataTable } from "@/components/data-table/entity-data-table";
import { unwrap } from "@/lib/action";
import type { DataTableFeatures } from "@/lib/data-table-features";
import type { AppRole } from "@/lib/permissions/types";
import type { VenueOpt } from "./venue-select";
import { ManageAccountButton } from "./account-forms";

export type AccountRow = {
  id: string;
  name: string;
  email: string;
  status: string;
  rolesLabel: string;
  roles: Array<{ id: string; role: AppRole; institutionId: string | null; venueId: string | null }>;
};

export function AccountsTable({
  rows,
  institutions,
  venues,
}: {
  rows: AccountRow[];
  institutions: Array<{ id: string; name: string; shortName: string }>;
  venues: VenueOpt[];
}) {
  const trailingColumn: ColumnDef<DataTableFeatures, AccountRow> = {
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => {
      const u = row.original;
      return (
        <div className="flex justify-end gap-2">
          <ManageAccountButton
            accountUser={{
              id: u.id,
              name: u.name,
              email: u.email,
              status: u.status,
            }}
            roles={u.roles}
            institutions={institutions}
            venues={venues}
          />
          <DeleteButton
            confirmTitle={`Delete ${u.name}?`}
            confirmDescription="This permanently removes the account and related roles."
            onDelete={async () => {
              unwrap(await deleteAccount(u.id));
            }}
          />
        </div>
      );
    },
    enableSorting: false,
    enableColumnFilter: false,
  };

  return (
    <EntityDataTable
      data={rows}
      ariaLabel="Accounts"
      trailingColumn={trailingColumn}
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
          id: "rolesLabel",
          accessorKey: "rolesLabel",
          label: "Roles",
          cell: (row) =>
            row.roles.length === 0 ? (
              <Tag>none</Tag>
            ) : (
              <span className="inline-flex flex-wrap gap-1">
                {row.roles.map((role) => (
                  <Tag key={role.id}>
                    {role.role}
                    {role.institutionId
                      ? `:${institutions.find((i) => i.id === role.institutionId)?.shortName ?? "?"}`
                      : ""}
                    {role.venueId
                      ? `:${venues.find((v) => v.id === role.venueId)?.name ?? "?"}`
                      : ""}
                  </Tag>
                ))}
              </span>
            ),
        },
      ]}
    />
  );
}
