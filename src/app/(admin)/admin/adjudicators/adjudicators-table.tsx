"use client";

import {
  deleteAdjudicatorProfile,
  deleteAdjudicatorProfiles,
} from "@/app/actions/adjudicators";
import { DeleteButton } from "@/components/delete-button";
import { EntityDataTable } from "@/components/data-table/entity-data-table";
import { actionsColumn } from "@/components/row-actions";
import { unwrap } from "@/lib/action";
import { AdjudicatorEditForm } from "./adjudicator-form";

export type AdjudicatorRow = {
  id: string;
  name: string;
  email: string;
  qualifications: string;
  active: string;
  userId: string;
  notes: string | null;
  rawActive: boolean;
};

export function AdjudicatorsTable({ rows }: { rows: AdjudicatorRow[] }) {
  const trailingColumn = actionsColumn<AdjudicatorRow>((p) => (
    <>
      <AdjudicatorEditForm
        profile={{
          id: p.id,
          name: p.name,
          qualifications: p.qualifications === "—" ? null : p.qualifications,
          notes: p.notes,
          active: p.rawActive,
        }}
      />
      <DeleteButton
        iconOnly
        label={`Remove ${p.name}`}
        confirmTitle={`Remove ${p.name}?`}
        onDelete={async () => {
          unwrap(await deleteAdjudicatorProfile(p.id));
        }}
      />
    </>
  ));

  return (
    <EntityDataTable
      data={rows}
      ariaLabel="Adjudicators"
      enableRowSelection
      bulkDelete={{
        entityLabel: "adjudicator",
        onDelete: async (ids) => {
          unwrap(await deleteAdjudicatorProfiles(ids));
        },
      }}
      trailingColumn={trailingColumn}
      columns={[
        { id: "name", accessorKey: "name", label: "Name" },
        { id: "email", accessorKey: "email", label: "Email" },
        {
          id: "qualifications",
          accessorKey: "qualifications",
          label: "Qualifications",
        },
        {
          id: "active",
          accessorKey: "active",
          label: "Active",
          variant: "select",
        },
      ]}
    />
  );
}
