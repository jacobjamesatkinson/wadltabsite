"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import {
  adjudicatorAvailability,
  adjudicatorProfiles,
  competitionTimeslots,
  roomAvailability,
  rooms,
  teamAvailability,
  teams,
  user,
  venues,
} from "@/db/schema";
import { action, UserError } from "@/lib/action";
import { getAuthContext, requirePerm } from "@/lib/auth/session";
import { createId } from "@/lib/id";
import { requirePermission } from "@/lib/permissions";

export const setTeamAvailability = action(async (
  roundId: string,
  teamId: string,
  available: boolean
) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "draws:manage");

  const [existing] = await db
    .select()
    .from(teamAvailability)
    .where(eq(teamAvailability.teamId, teamId));

  const match = (
    await db.select().from(teamAvailability).where(eq(teamAvailability.roundId, roundId))
  ).find((r) => r.teamId === teamId);

  if (match) {
    await db
      .update(teamAvailability)
      .set({ available })
      .where(eq(teamAvailability.id, match.id));
  } else {
    await db.insert(teamAvailability).values({
      id: createId("tav"),
      teamId,
      roundId,
      available,
    });
  }

  void existing;
  revalidatePath(`/admin/rounds/${roundId}/availability`);
  revalidatePath(`/admin/rounds/${roundId}/draw`);
});

export const setRoomAvailability = action(async (
  roundId: string,
  roomId: string,
  available: boolean
) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "draws:manage");

  const rows = await db
    .select()
    .from(roomAvailability)
    .where(eq(roomAvailability.roundId, roundId));
  const match = rows.find((r) => r.roomId === roomId);

  if (match) {
    await db
      .update(roomAvailability)
      .set({ available })
      .where(eq(roomAvailability.id, match.id));
  } else {
    await db.insert(roomAvailability).values({
      id: createId("rav"),
      roomId,
      roundId,
      available,
    });
  }

  revalidatePath(`/admin/rounds/${roundId}/availability`);
  revalidatePath(`/admin/rounds/${roundId}/draw`);
});

async function saveAdjudicatorAvailability(
  roundId: string,
  adjudicatorId: string,
  places: Array<{ venueId: string; timeslotId: string }>,
  available: boolean
) {
  if (places.length > 0) {
    await db
      .insert(adjudicatorAvailability)
      .values(places.map((p) => ({ id: createId("aav"), adjudicatorId, roundId, ...p, available })))
      .onConflictDoUpdate({
        target: [
          adjudicatorAvailability.adjudicatorId,
          adjudicatorAvailability.roundId,
          adjudicatorAvailability.venueId,
          adjudicatorAvailability.timeslotId,
        ],
        set: { available },
      });
  }
  revalidatePath(`/admin/rounds/${roundId}/availability`);
  revalidatePath(`/admin/rounds/${roundId}/adjudicators`);
  revalidatePath(`/admin/adjudicators/${adjudicatorId}`);
  revalidatePath("/adjudicator/availability");
}

const availabilitySchema = z.object({
  adjudicatorId: z.string(),
  roundId: z.string(),
  venueId: z.string(),
  timeslotIds: z.array(z.string()).min(1).max(50),
  available: z.boolean(),
});

/** Say whether an adjudicator can judge at one venue in a round, for the timeslots given. */
export const setAdjudicatorAvailability = action(async (
  input: z.infer<typeof availabilitySchema>
) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  const data = availabilitySchema.parse(input);
  const profile = await db.query.adjudicatorProfiles.findFirst({
    where: (t, { eq: e }) => e(t.id, data.adjudicatorId),
  });
  if (!profile) throw new UserError("NOT_FOUND");
  if (ctx.status !== "active" || profile.userId !== ctx.userId) {
    requirePermission(ctx, "adjudicators:manage");
  }
  await saveAdjudicatorAvailability(
    data.roundId,
    data.adjudicatorId,
    [...new Set(data.timeslotIds)].map((timeslotId) => ({ venueId: data.venueId, timeslotId })),
    data.available
  );
});

/** Set one adjudicator's availability at every venue and timeslot in the round. */
export const setAdjudicatorRoundAvailability = action(async (
  roundId: string,
  adjudicatorId: string,
  available: boolean
) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "adjudicators:manage");

  const round = await db.query.rounds.findFirst({ where: (t, { eq: e }) => e(t.id, roundId) });
  if (!round) throw new UserError("NOT_FOUND");
  const [slots, venueRows] = await Promise.all([
    db
      .select({ id: competitionTimeslots.id })
      .from(competitionTimeslots)
      .where(eq(competitionTimeslots.competitionId, round.competitionId)),
    db.select({ id: venues.id }).from(venues).where(eq(venues.status, "active")),
  ]);
  await saveAdjudicatorAvailability(
    roundId,
    adjudicatorId,
    venueRows.flatMap((v) => slots.map((s) => ({ venueId: v.id, timeslotId: s.id }))),
    available
  );
});

export type AvailabilityItem = {
  id: string;
  name: string;
  available: boolean;
  /** Said under the name when they can only do part of the round. */
  note?: string;
  /** Record page, where one exists. */
  href?: string;
};

export async function loadRoundAvailability(roundId: string): Promise<{
  teams: AvailabilityItem[];
  rooms: AvailabilityItem[];
  adjudicators: AvailabilityItem[];
}> {
  // Exported here, so callable by anyone; the admin layout's check does not cover it.
  await requirePerm("draws:manage");

  const [teamRows, roomRows, adjRows, users, teamAvail, roomAvail, adjAvail, venueRows, slotRows] =
    await Promise.all([
      db.select().from(teams).where(eq(teams.status, "active")),
      db.select().from(rooms),
      db.select().from(adjudicatorProfiles).where(eq(adjudicatorProfiles.active, true)),
      db.select({ id: user.id, name: user.name }).from(user),
      db.select().from(teamAvailability).where(eq(teamAvailability.roundId, roundId)),
      db.select().from(roomAvailability).where(eq(roomAvailability.roundId, roundId)),
      db
        .select()
        .from(adjudicatorAvailability)
        .where(
          and(
            eq(adjudicatorAvailability.roundId, roundId),
            eq(adjudicatorAvailability.available, false)
          )
        ),
      db.select({ id: venues.id }).from(venues).where(eq(venues.status, "active")),
      db.select({ id: competitionTimeslots.id }).from(competitionTimeslots),
    ]);

  const userName = new Map(users.map((u) => [u.id, u.name]));
  const teamAvailMap = new Map(teamAvail.map((a) => [a.teamId, a.available]));
  const roomAvailMap = new Map(roomAvail.map((a) => [a.roomId, a.available]));

  const activeVenues = new Set(venueRows.map((x) => x.id));
  const places = venueRows.length * slotRows.length;
  const ruledOut = (id: string) =>
    adjAvail.filter((a) => a.adjudicatorId === id && activeVenues.has(a.venueId)).length;

  return {
    teams: teamRows.map((t) => ({
      id: t.id,
      name: t.name,
      available: teamAvailMap.get(t.id) ?? true,
    })),
    rooms: roomRows.map((r) => ({
      id: r.id,
      name: r.identifier,
      available: roomAvailMap.get(r.id) ?? r.available,
    })),
    adjudicators: adjRows.map((a) => {
      const out = ruledOut(a.id);
      const free = places - out;
      return {
        id: a.id,
        name: userName.get(a.userId) ?? a.id,
        available: free > 0,
        note: out > 0 && free > 0 ? `Free for ${free} of ${places} timeslots` : undefined,
        href: `/admin/adjudicators/${a.id}`,
      };
    }),
  };
}
