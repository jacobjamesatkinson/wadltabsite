"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createRoom, updateRoom } from "@/app/actions/venues";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { unwrap } from "@/lib/action";

export function RoomForm({ venueId }: { venueId: string }) {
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
          toast.success("Room added");
          router.refresh();
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Failed");
        }
      }}
    >
      <Input
        placeholder="Room ID"
        className="h-8 w-28"
        value={identifier}
        onChange={(e) => setIdentifier(e.target.value)}
        required
      />
      <Button size="sm" type="submit">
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
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [identifier, setIdentifier] = useState(room.identifier);
  const [available, setAvailable] = useState(room.available);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setIdentifier(room.identifier);
          setAvailable(room.available);
        }
      }}
    >
      <DialogTrigger render={<Button type="button" size="sm" variant="outline" />}>
        Edit
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit room</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              unwrap(await updateRoom(room.id, {
                identifier,
                available,
              }));
              toast.success("Room updated");
              setOpen(false);
              router.refresh();
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Failed");
            }
          }}
        >
          <div className="space-y-1">
            <Label>Identifier</Label>
            <Input value={identifier} onChange={(e) => setIdentifier(e.target.value)} required />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={available}
              onChange={(e) => setAvailable(e.target.checked)}
            />
            Available
          </label>
          <Button type="submit">Save</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
