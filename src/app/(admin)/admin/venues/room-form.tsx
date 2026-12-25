"use client";

import { App, Button, Checkbox, Input, Modal } from "antd";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createRoom, updateRoom } from "@/app/actions/venues";
import { EditIconButton } from "@/components/row-actions";
import { unwrap } from "@/lib/action";

export function RoomForm({ venueId }: { venueId: string }) {
  const { message } = App.useApp();
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");

  return (
    <form
      className="flex gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          unwrap(await createRoom({ venueId, identifier }));
          setIdentifier("");
          message.success("Room added");
          router.refresh();
        } catch (err) {
          message.error(err instanceof Error ? err.message : "Failed");
        }
      }}
    >
      <Input
        placeholder="Room ID"
        aria-label="Room ID"
        size="small"
        className="w-28"
        value={identifier}
        onChange={(e) => setIdentifier(e.target.value)}
        required
      />
      <Button type="primary" size="small" htmlType="submit">
        Add room
      </Button>
    </form>
  );
}

export function RoomEditButton({
  room,
}: {
  room: { id: string; identifier: string; available: boolean };
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [identifier, setIdentifier] = useState(room.identifier);
  const [available, setAvailable] = useState(room.available);

  return (
    <>
      <EditIconButton
        label={`Edit room ${room.identifier}`}
        onClick={() => {
          setOpen(true);

          setIdentifier(room.identifier);
          setAvailable(room.available);
        }}
      />
      <Modal
        open={open}
        onCancel={() => setOpen(false)}
        title="Edit room"
        footer={null}
        destroyOnHidden
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              unwrap(
                await updateRoom(room.id, {
                  identifier,
                  available,
                })
              );
              message.success("Room updated");
              setOpen(false);
              router.refresh();
            } catch (err) {
              message.error(err instanceof Error ? err.message : "Failed");
            }
          }}
        >
          <div className="space-y-1">
            <label htmlFor="room-identifier">Identifier</label>
            <Input
              id="room-identifier"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
            />
          </div>
          <Checkbox checked={available} onChange={(e) => setAvailable(e.target.checked)}>
            Available
          </Checkbox>
          <Button type="primary" htmlType="submit">
            Save
          </Button>
        </form>
      </Modal>
    </>
  );
}
