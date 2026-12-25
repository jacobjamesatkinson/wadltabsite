"use client";

import { deleteRoom, deleteVenue } from "@/app/actions/venues";
import { DeleteButton } from "@/components/delete-button";
import { EntityDataTable } from "@/components/data-table/entity-data-table";
import { actionsColumn } from "@/components/row-actions";
import { unwrap } from "@/lib/action";
import { RoomEditButton, RoomForm } from "./room-form";
import { VenueForm } from "./venue-form";

export type RoomTableRow = {
  id: string;
  venueId: string;
  venueName: string;
  room: string;
  available: string;
  availableValue: boolean;
  identifier: string;
};

export type VenueHeader = {
  id: string;
  name: string;
  address: string | null;
  mapUrl: string | null;
  status: string;
  rosterDay: string | null;
};

export function VenuesTable({ venues, rooms }: { venues: VenueHeader[]; rooms: RoomTableRow[] }) {
  const trailingColumn = actionsColumn<RoomTableRow>((r) => (
    <>
      <RoomEditButton
        room={{
          id: r.id,
          identifier: r.identifier,
          available: r.availableValue,
        }}
      />
      <DeleteButton
        iconOnly
        label={`Delete room ${r.room}`}
        confirmTitle={`Delete room ${r.room}?`}
        onDelete={async () => {
          unwrap(await deleteRoom(r.id));
        }}
      />
    </>
  ));

  return (
    <div className="space-y-6">
      {venues.map((v) => (
          <section key={v.id} id={v.id} className="scroll-mt-16 space-y-3 pb-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{v.name}</h2>
                <p className="text-sm text-muted-foreground">{v.address}</p>
                <p className="mt-1 text-sm">
                  Roster: <span className="font-medium">{v.rosterDay ?? "Unassigned"}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <VenueForm venue={v} />
                <DeleteButton
                  confirmTitle={`Delete ${v.name}?`}
                  confirmDescription="Rooms in this venue will also be deleted."
                  onDelete={async () => {
                    unwrap(await deleteVenue(v.id));
                  }}
                />
                <RoomForm venueId={v.id} />
              </div>
            </div>
            <EntityDataTable
              data={rooms.filter((r) => r.venueId === v.id)}
              ariaLabel={`${v.name} rooms`}
              trailingColumn={trailingColumn}
              columns={[
                { id: "room", accessorKey: "room", label: "Room" },
                {
                  id: "available",
                  accessorKey: "available",
                  label: "Available",
                  variant: "select",
                },
              ]}
            />
          </section>
      ))}
    </div>
  );
}
