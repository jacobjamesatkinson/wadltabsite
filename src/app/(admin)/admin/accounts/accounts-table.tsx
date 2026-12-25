"use client";

import { Tag } from "antd";
import { deleteAccount } from "@/app/actions/accounts";
import { DeleteButton } from "@/components/delete-button";
import { EntityDataTable } from "@/components/data-table/entity-data-table";
import { actionsColumn } from "@/components/row-actions";
import { StatusTag } from "@/components/status-tag";
import { unwrap } from "@/lib/action";
import { LOGIN_METHOD_LABELS, type LoginMethod } from "@/lib/auth/login-method";
import type { AppRole } from "@/lib/permissions/types";
import type { VenueOpt } from "./venue-select";
import { ManageAccountButton } from "./account-forms";

export type AccountRow = {
  id: string;
  name: string;
  email: string;
  status: string;
  loginMethod: LoginMethod;
  rolesLabel: string;
  roles: Array<{ id: string; role: AppRole; institutionId: string | null; venueId: string | null }>;
};

export function AccountsTable({
  rows,
  institutions,
  venues,
  googleEnabled,
}: {
  rows: AccountRow[];
  institutions: Array<{ id: string; name: string; shortName: string }>;
  venues: VenueOpt[];
  googleEnabled: boolean;
}) {
  const trailingColumn = actionsColumn<AccountRow>((u) => (
    <>
      <ManageAccountButton
        accountUser={{
          id: u.id,
          name: u.name,
          email: u.email,
          status: u.status,
          loginMethod: u.loginMethod,
        }}
        googleEnabled={googleEnabled}
        roles={u.roles}
        institutions={institutions}
        venues={venues}
      />
      <DeleteButton
        iconOnly
        label={`Delete ${u.name}`}
        confirmTitle={`Delete ${u.name}?`}
        confirmDescription="This permanently removes the account and related roles."
        onDelete={async () => {
          unwrap(await deleteAccount(u.id));
        }}
      />
    </>
  ));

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
            <StatusTag status={row.status} />
          ),
        },
        {
          id: "loginMethod",
          accessorKey: "loginMethod",
          label: "Login",
          variant: "select",
          cell: (row) => LOGIN_METHOD_LABELS[row.loginMethod],
        },
        {
          id: "rolesLabel",
          accessorKey: "rolesLabel",
          label: "Roles",
          cell: (row) =>
            row.roles.length === 0 ? (
              <span className="text-muted-foreground">None</span>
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
