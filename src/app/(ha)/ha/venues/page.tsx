import { Card, Tag } from "@/components/antd";
import { db } from "@/db";
import { requireAuth } from "@/lib/auth/session";
import { canManageVenue } from "@/lib/permissions";
import { PageHeader } from "@/components/page-header";
import { StaticTable } from "@/components/static-table";
import { RoomForm } from "@/app/(admin)/admin/venues/room-form";

export default async function HaVenuesPage() {
  const ctx = await requireAuth();
  const [allVenues, rooms] = await Promise.all([
    db.query.venues.findMany(),
    db.query.rooms.findMany(),
  ]);

  const venues = allVenues.filter((v) => canManageVenue(ctx, v.id));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Venue management"
        description="Logical room layout — floor plans optional"
      />
      {venues.map((v) => {
        const venueRooms = rooms.filter((r) => r.venueId === v.id);
        return (
          <Card
            key={v.id}
            extra={<RoomForm venueId={v.id} />}
            title={
              <div className="py-3 whitespace-normal">
                <h2 className="text-base font-semibold">{v.name}</h2>
                <p className="text-sm font-normal text-muted-foreground">
                  {[v.address, v.rosterDay ? `Roster: ${v.rosterDay}` : null]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            }
          >
            <StaticTable
              ariaLabel={`${v.name} rooms`}
              emptyText="No rooms yet"
              columns={[{ title: "Room" }, { title: "Available" }]}
              rows={venueRooms.map((r) => ({
                key: r.id,
                cells: [
                  r.identifier,
                  <Tag key="status" color={r.available ? "success" : "default"}>
                    {r.available ? "Open" : "Closed"}
                  </Tag>,
                ],
              }))}
            />
          </Card>
        );
      })}
    </div>
  );
}
