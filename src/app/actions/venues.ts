"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { atomic, db } from "@/db";
import { rooms, venues } from "@/db/schema";
import { action, UserError } from "@/lib/action";
import { writeAudit } from "@/lib/audit";
import { getAuthContext } from "@/lib/auth/session";
import { nextId } from "@/lib/next-id";
import { requireAllVenues, requireVenue } from "@/lib/permissions";

const venueMapUrl = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || null)
  .refine((value) => value == null || /^https?:\/\//i.test(value), "Enter a link starting with http:// or https://");

async function roomVenueId(roomId: string) {
  const room = await db.query.rooms.findFirst({ where: (t, { eq: e }) => e(t.id, roomId) });
  if (!room) throw new UserError("NOT_FOUND");
  return room.venueId;
}

export const createVenue = action(atomic(async (input: {
  name: string;
  address?: string;
  mapUrl?: string;
  rosterDay?: string | null;
}) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requireAllVenues(ctx);
  const data = z
    .object({
      name: z.string().min(1, "Enter a name"),
      address: z.string().optional(),
      mapUrl: venueMapUrl,
      rosterDay: z.string().nullable().optional(),
    })
    .parse(input);
  const id = await nextId("venues");
  await db.insert(venues).values({
    id,
    name: data.name,
    address: data.address,
    mapUrl: data.mapUrl,
    rosterDay: data.rosterDay || null,
  });
  await writeAudit({
    actorId: ctx.userId,
    action: "venue.create",
    entityType: "venue",
    entityId: id,
    details: data,
  });
  revalidatePath("/admin/venues");
  revalidatePath("/ha/venues");
  return { id };
}));

export const createRoom = action(atomic(async (input: {
  venueId: string;
  identifier: string;
  capacity?: number;
}) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requireVenue(ctx, input.venueId);
  const data = z
    .object({
      venueId: z.string(),
      identifier: z.string().min(1, "Enter a room name"),
      capacity: z.number().optional(),
    })
    .parse(input);
  const id = await nextId("rooms");
  await db.insert(rooms).values({
    id,
    venueId: data.venueId,
    identifier: data.identifier,
    capacity: data.capacity,
  });
  await writeAudit({
    actorId: ctx.userId,
    action: "room.create",
    entityType: "room",
    entityId: id,
    details: data,
  });
  revalidatePath("/admin/venues");
  revalidatePath("/ha/venues");
  return { id };
}));

export const updateVenue = action(atomic(async (
  id: string,
  input: {
    name: string;
    address?: string;
    mapUrl?: string;
    status?: string;
    rosterDay?: string | null;
  }
) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requireVenue(ctx, id);
  const data = z
    .object({
      name: z.string().min(1, "Enter a name"),
      address: z.string().optional(),
      mapUrl: venueMapUrl,
      status: z.string().optional(),
      rosterDay: z.string().nullable().optional(),
    })
    .parse(input);
  await db
    .update(venues)
    .set({
      name: data.name,
      address: data.address,
      mapUrl: data.mapUrl,
      rosterDay: data.rosterDay === undefined ? undefined : data.rosterDay || null,
      status: data.status ?? "active",
      updatedAt: new Date(),
    })
    .where(eq(venues.id, id));
  await writeAudit({
    actorId: ctx.userId,
    action: "venue.update",
    entityType: "venue",
    entityId: id,
    details: data,
  });
  revalidatePath("/admin/venues");
  revalidatePath("/ha/venues");
}));

export const deleteVenue = action(atomic(async (id: string) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requireAllVenues(ctx);
  await db.delete(rooms).where(eq(rooms.venueId, id));
  await db.delete(venues).where(eq(venues.id, id));
  await writeAudit({
    actorId: ctx.userId,
    action: "venue.delete",
    entityType: "venue",
    entityId: id,
  });
  revalidatePath("/admin/venues");
  revalidatePath("/ha/venues");
}));

export const updateRoom = action(atomic(async (
  roomId: string,
  input: { identifier: string; capacity?: number | null; available?: boolean }
) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requireVenue(ctx, await roomVenueId(roomId));
  const data = z
    .object({
      identifier: z.string().min(1, "Enter a room name"),
      capacity: z.number().nullable().optional(),
      available: z.boolean().optional(),
    })
    .parse(input);
  await db
    .update(rooms)
    .set({
      identifier: data.identifier,
      capacity: data.capacity ?? null,
      available: data.available ?? true,
    })
    .where(eq(rooms.id, roomId));
  await writeAudit({
    actorId: ctx.userId,
    action: "room.update",
    entityType: "room",
    entityId: roomId,
    details: data,
  });
  revalidatePath("/admin/venues");
  revalidatePath("/ha/venues");
}));

export const deleteRoom = action(atomic(async (roomId: string) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requireVenue(ctx, await roomVenueId(roomId));
  await db.delete(rooms).where(eq(rooms.id, roomId));
  await writeAudit({
    actorId: ctx.userId,
    action: "room.delete",
    entityType: "room",
    entityId: roomId,
  });
  revalidatePath("/admin/venues");
  revalidatePath("/ha/venues");
}));
