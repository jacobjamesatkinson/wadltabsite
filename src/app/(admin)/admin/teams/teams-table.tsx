"use client";

import { useMemo } from "react";
import Link from "next/link";
import { deleteTeams } from "@/app/actions/teams";
import { DeleteButton } from "@/components/delete-button";
import { EntityDataTable } from "@/components/data-table/entity-data-table";
import { DivisionChip } from "@/components/division-chip";
import { actionsColumn } from "@/components/row-actions";
import { StatusTag } from "@/components/status-tag";
import { unwrap } from "@/lib/action";
import { TeamForm, type TeamFormProps } from "./team-form";

export type TeamTableRow = {
  id: string;
  name: string;
  identifier: string;
  institution: string;
  division: string;
  divisionSort: number;
  divisionChipColor: string | null;
  venue: string;
  timeslot: string;
  record: string;
  speakers: number;
  status: string;
  /** Stored values, for the edit form. */
  team: NonNullable<TeamFormProps["team"]>;
};

type TeamFormOptions = Pick<
  TeamFormProps,
  "competitionId" | "institutions" | "divisions" | "venues" | "timeslots"
>;

export function TeamsTable({
  rows,
  formOptions,
}: {
  rows: TeamTableRow[];
  formOptions: TeamFormOptions;
}) {
  const trailingColumn = useMemo(
    () =>
      actionsColumn<TeamTableRow>((row) => (
        <>
          <TeamForm {...formOptions} team={row.team} iconTrigger />
          <DeleteButton
            iconOnly
            label={`Delete ${row.name}`}
            confirmTitle={`Delete ${row.name}?`}
            onDelete={async () => {
              unwrap(await deleteTeams([row.id]));
            }}
          />
        </>
      )),
    [formOptions]
  );

  return (
    <EntityDataTable
      data={rows}
      ariaLabel="Teams"
      enableRowSelection
      initialSorting={[{ id: "name", desc: false }]}
      bulkDelete={{
        entityLabel: "team",
        onDelete: async (ids) => {
          unwrap(await deleteTeams(ids));
        },
      }}
      trailingColumn={trailingColumn}
      columns={[
        {
          id: "name",
          accessorKey: "name",
          label: "Team",
          cell: (row) => (
            <Link href={`/admin/teams/${row.id}`}>{row.name}</Link>
          ),
        },
        { id: "institution", accessorKey: "institution", label: "Institution" },
        {
          id: "division",
          accessorKey: "division",
          label: "Division",
          variant: "select",
          cell: (row) => (
            <DivisionChip name={row.division} color={row.divisionChipColor} />
          ),
          compare: (a, b) =>
            a.divisionSort - b.divisionSort ||
            a.division.localeCompare(b.division),
        },
        { id: "venue", accessorKey: "venue", label: "Venue" },
        { id: "timeslot", accessorKey: "timeslot", label: "Timeslot" },
        { id: "record", accessorKey: "record", label: "W–L", variant: "text" },
        {
          id: "speakers",
          accessorKey: "speakers",
          label: "Speakers",
          variant: "number",
        },
        {
          id: "status",
          accessorKey: "status",
          label: "Status",
          variant: "select",
          cell: (row) => <StatusTag status={row.status} />,
        },
      ]}
    />
  );
}
