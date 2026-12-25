"use client";

import Link from "next/link";
import { deleteInstitutions } from "@/app/actions/institutions";
import { DeleteButton } from "@/components/delete-button";
import { EntityDataTable } from "@/components/data-table/entity-data-table";
import { actionsColumn } from "@/components/row-actions";
import { StatusTag } from "@/components/status-tag";
import { unwrap } from "@/lib/action";
import { InstitutionForm } from "./institution-form";

export type InstitutionRow = {
  id: string;
  name: string;
  shortName: string;
  status: string;
  logoUrl: string | null;
  teams: number;
  coordinators: number;
};

const trailingColumn = actionsColumn<InstitutionRow>((row) => (
  <>
    <InstitutionForm iconTrigger institution={row} />
    <DeleteButton
      iconOnly
      label={`Delete ${row.name}`}
      confirmTitle={`Delete ${row.name}?`}
      onDelete={async () => {
        unwrap(await deleteInstitutions([row.id]));
      }}
    />
  </>
));

export function InstitutionsTable({ rows }: { rows: InstitutionRow[] }) {
  return (
    <EntityDataTable
      data={rows}
      ariaLabel="Institutions"
      enableRowSelection
      bulkDelete={{
        entityLabel: "institution",
        onDelete: async (ids) => {
          unwrap(await deleteInstitutions(ids));
        },
      }}
      trailingColumn={trailingColumn}
      columns={[
        {
          id: "name",
          accessorKey: "name",
          label: "Name",
          cell: (row) => (
            <Link href={`/admin/institutions/${row.id}`}>{row.name}</Link>
          ),
        },
        { id: "shortName", accessorKey: "shortName", label: "Short name" },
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
          id: "teams",
          accessorKey: "teams",
          label: "Teams",
          variant: "number",
        },
        {
          id: "coordinators",
          accessorKey: "coordinators",
          label: "Coordinators",
          variant: "number",
        },
      ]}
    />
  );
}
