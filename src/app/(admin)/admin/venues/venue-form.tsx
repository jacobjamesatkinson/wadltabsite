"use client";

import { App, Button, Input, Modal, Select } from "antd";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createVenue, updateVenue } from "@/app/actions/venues";
import { ROSTER_DAYS } from "@/db/schema";
import { unwrap } from "@/lib/action";

export function VenueForm({
  venue,
}: {
  venue?: {
    id: string;
    name: string;
    address: string | null;
    status: string;
    rosterDay: string | null;
  };
} = {}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(venue?.name ?? "");
  const [address, setAddress] = useState(venue?.address ?? "");
  const [rosterDay, setRosterDay] = useState(venue?.rosterDay ?? "");
  const editing = Boolean(venue);

  return (
    <>
      <Button
        size={editing ? "small" : "middle"}
        type={editing ? "default" : "primary"}
        onClick={() => {
          setOpen(true);
          if (venue) {
            setName(venue.name);
            setAddress(venue.address ?? "");
            setRosterDay(venue.rosterDay ?? "");
          }
        }}
      >
        {editing ? "Edit" : "Add venue"}
      </Button>
      <Modal
        open={open}
        onCancel={() => setOpen(false)}
        title={editing ? "Edit venue" : "Add venue"}
        footer={null}
        destroyOnHidden
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              if (venue) {
                unwrap(
                  await updateVenue(venue.id, {
                    name,
                    address,
                    status: venue.status,
                    rosterDay: rosterDay || null,
                  })
                );
                message.success("Venue updated");
              } else {
                unwrap(
                  await createVenue({
                    name,
                    address,
                    rosterDay: rosterDay || null,
                  })
                );
                message.success("Venue created");
                setName("");
                setAddress("");
                setRosterDay("");
              }
              setOpen(false);
              router.refresh();
            } catch (err) {
              message.error(err instanceof Error ? err.message : "Failed");
            }
          }}
        >
          <div className="space-y-1">
            <label htmlFor="venue-name">Name</label>
            <Input
              id="venue-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="venue-address">Address</label>
            <Input
              id="venue-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="venue-roster-day">Roster day</label>
            <Select
              id="venue-roster-day"
              className="w-full"
              value={rosterDay}
              onChange={setRosterDay}
              options={[
                { value: "", label: "Unassigned" },
                ...ROSTER_DAYS.map((day) => ({ value: day, label: day })),
              ]}
            />
            <p className="text-xs text-muted-foreground">
              Two-week roster relative to each round&apos;s Monday start. For example, Tuesday A is the day
              after that Monday; Tuesday B is a week later.
            </p>
          </div>
          <Button type="primary" htmlType="submit">
            {editing ? "Save" : "Create"}
          </Button>
        </form>
      </Modal>
    </>
  );
}
