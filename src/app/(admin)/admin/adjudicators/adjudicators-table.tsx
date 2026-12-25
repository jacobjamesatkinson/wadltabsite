"use client";

import Link from "next/link";
import {
  deleteAdjudicatorProfile,
  deleteAdjudicatorProfiles,
} from "@/app/actions/adjudicators";
import { DeleteButton } from "@/components/delete-button";
import { EntityDataTable } from "@/components/data-table/entity-data-table";
import { PersonAvatar } from "@/components/person-avatar";
import { actionsColumn } from "@/components/row-actions";
import { unwrap } from "@/lib/action";
import { AdjudicatorEditForm } from "./adjudicator-form";

export type AdjudicatorRow = {
  id: string;
  name: string;
  email: string;
  qualifications: string;
  rating: number | null;
  photoUrl: string | null;
  active: string;
  notes: string | null;
  rawActive: boolean;
};

export function AdjudicatorsTable({ rows }: { rows: AdjudicatorRow[] }) {
  const trailingColumn = actionsColumn<AdjudicatorRow>((p) => (
    <>
      <AdjudicatorEditForm
        iconTrigger
        profile={{
          id: p.id,
          name: p.name,
          qualifications: p.qualifications === "—" ? null : p.qualifications,
          notes: p.notes,
          rating: p.rating,
          photoUrl: p.photoUrl,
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
        {
          id: "name",
          accessorKey: "name",
          label: "Name",
          cell: (p) => (
            <span className="flex items-center gap-2.5">
              <PersonAvatar name={p.name} photoUrl={p.photoUrl} />
              <Link href={`/admin/adjudicators/${p.id}`}>{p.name}</Link>
            </span>
          ),
        },
        {
          id: "rating",
          accessorKey: "rating",
          label: "Rating",
          variant: "number",
          cell: (p) => p.rating ?? <span className="text-muted-foreground">Unrated</span>,
          compare: (a, b) => (a.rating ?? -1) - (b.rating ?? -1),
        },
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
