"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { hashPassword } from "better-auth/crypto";
import { atomic, db } from "@/db";
import {
  account,
  adjudicatorAssignments,
  adjudicatorAvailability,
  adjudicatorPhotos,
  adjudicatorProfiles,
  rounds,
  user,
  userRoles,
} from "@/db/schema";
import { action, UserError } from "@/lib/action";
import { allocateVenue } from "@/lib/adjudicators/allocate";
import { type AllocationData, loadAllocationData } from "@/lib/adjudicators/load";
import { ADJ_ROLES } from "@/lib/adjudicators/roles";
import { checkChanges, type PanelChange } from "@/lib/adjudicators/rules";
import { writeAudit } from "@/lib/audit";
import { getAuthContext } from "@/lib/auth/session";
import { createId } from "@/lib/id";
import { nextId } from "@/lib/next-id";
import { hasPermission, requirePermission, requireVenue } from "@/lib/permissions";
import { pngBase64, pngDataUrl } from "@/lib/png-data-url";

const ratingSchema = z
  .number()
  .int("Ratings are whole numbers")
  .min(0, "Ratings go from 0 to 100")
  .max(100, "Ratings go from 0 to 100")
  .nullable()
  .optional();

export const createAdjudicator = action(atomic(async (input: {
  name: string;
  email: string;
  password?: string;
  qualifications?: string;
  rating?: number | null;
}) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "adjudicators:manage");
  const data = z
    .object({
      name: z.string().min(1, "Enter a name"),
      email: z.string().email("Enter a valid email address"),
      password: z.string().min(8, "Use at least 8 characters for the password").optional(),
      qualifications: z.string().optional(),
      rating: ratingSchema,
    })
    .parse(input);

  let u = await db.query.user.findFirst({
    where: (t, { eq: e }) => e(t.email, data.email.toLowerCase()),
  });
  if (!u) {
    const userId = createId("usr");
    await db.insert(user).values({
      id: userId,
      name: data.name,
      email: data.email.toLowerCase(),
      emailVerified: true,
      status: "active",
    });
    if (data.password) {
      await db.insert(account).values({
        id: createId("acc"),
        accountId: userId,
        providerId: "credential",
        userId,
        password: await hashPassword(data.password),
      });
    }
    u = (await db.query.user.findFirst({
      where: (t, { eq: e }) => e(t.id, userId),
    }))!;
  }

  const existingRole = await db.query.userRoles.findFirst({
    where: (t, { and: a, eq: e }) =>
      a(e(t.userId, u!.id), e(t.role, "adjudicator")),
  });
  if (!existingRole) {
    await db.insert(userRoles).values({
      id: createId("role"),
      userId: u.id,
      role: "adjudicator",
    });
  }

  const existingProfile = await db.query.adjudicatorProfiles.findFirst({
    where: (t, { eq: e }) => e(t.userId, u!.id),
  });
  if (existingProfile) throw new UserError("Adjudicator profile already exists");

  const id = await nextId("adjudicator_profiles");
  await db.insert(adjudicatorProfiles).values({
    id,
    userId: u.id,
    qualifications: data.qualifications,
    rating: data.rating,
    active: true,
  });
  await writeAudit({
    actorId: ctx.userId,
    action: "adjudicator.create",
    entityType: "adjudicator_profile",
    entityId: id,
    details: { email: data.email },
  });
  revalidatePath("/admin/adjudicators");
  revalidatePath("/admin/accounts");
  return { id };
}));

export const updateAdjudicatorProfile = action(atomic(async (
  id: string,
  input: {
    qualifications?: string;
    notes?: string;
    active?: boolean;
    name?: string;
    /** Null clears it. */
    rating?: number | null;
  }
) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "adjudicators:manage");
  const data = z
    .object({
      qualifications: z.string().optional(),
      notes: z.string().optional(),
      active: z.boolean().optional(),
      rating: ratingSchema,
      name: z.string().min(1, "Enter a name").optional(),
    })
    .parse(input);

  const profile = await db.query.adjudicatorProfiles.findFirst({
    where: (t, { eq: e }) => e(t.id, id),
  });
  if (!profile) throw new UserError("NOT_FOUND");

  await db
    .update(adjudicatorProfiles)
    .set({
      qualifications: data.qualifications ?? profile.qualifications,
      notes: data.notes ?? profile.notes,
      active: data.active ?? profile.active,
      rating: data.rating === undefined ? profile.rating : data.rating,
    })
    .where(eq(adjudicatorProfiles.id, id));

  if (data.name) {
    await db
      .update(user)
      .set({ name: data.name, updatedAt: new Date() })
      .where(eq(user.id, profile.userId));
  }

  await writeAudit({
    actorId: ctx.userId,
    action: "adjudicator.update",
    entityType: "adjudicator_profile",
    entityId: id,
    details: data,
  });
  revalidatePath("/admin/adjudicators");
  revalidatePath(`/admin/adjudicators/${id}`);
}));

export const deleteAdjudicatorProfile = action(atomic(async (id: string) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "adjudicators:manage");
  await db.delete(adjudicatorAssignments).where(eq(adjudicatorAssignments.adjudicatorId, id));
  await db.delete(adjudicatorAvailability).where(eq(adjudicatorAvailability.adjudicatorId, id));
  await db.delete(adjudicatorProfiles).where(eq(adjudicatorProfiles.id, id));
  await writeAudit({
    actorId: ctx.userId,
    action: "adjudicator.delete",
    entityType: "adjudicator_profile",
    entityId: id,
  });
  revalidatePath("/admin/adjudicators");
}));

export const deleteAdjudicatorProfiles = action(atomic(async (ids: string[]) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "adjudicators:manage");

  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return { deleted: 0 };

  for (const id of unique) {
    await db
      .delete(adjudicatorAssignments)
      .where(eq(adjudicatorAssignments.adjudicatorId, id));
    await db
      .delete(adjudicatorAvailability)
      .where(eq(adjudicatorAvailability.adjudicatorId, id));
    await db.delete(adjudicatorProfiles).where(eq(adjudicatorProfiles.id, id));
    await writeAudit({
      actorId: ctx.userId,
      action: "adjudicator.delete",
      entityType: "adjudicator_profile",
      entityId: id,
      details: { via: "bulk" },
    });
  }
  revalidatePath("/admin/adjudicators");
  return { deleted: unique.length };
}));


function revalidateAllocation(roundId: string) {
  for (const p of [
    `/admin/rounds/${roundId}/adjudicators`,
    `/admin/rounds/${roundId}/display`,
    `/admin/rounds/${roundId}/draw`,
    "/admin/adjudicators",
    "/ha/draw",
    "/ha/ballots",
    "/adjudicator",
    "/public/draw",
    "/",
  ]) {
    revalidatePath(p);
  }
  revalidatePath("/admin/debates/[id]", "page");
  revalidatePath("/admin/adjudicators/[id]", "page");
}

async function requireAllocator() {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  if (!hasPermission(ctx, "adjudicators:manage") && !hasPermission(ctx, "ha:venue_manage")) {
    throw new UserError("FORBIDDEN");
  }
  return ctx;
}

const panelSchema = z
  .array(z.object({ adjudicatorId: z.string(), role: z.enum(ADJ_ROLES) }))
  .max(20);
const saveSchema = z.object({
  roundId: z.string(),
  changes: z
    .array(z.object({ debateId: z.string(), before: panelSchema, after: panelSchema }))
    .min(1)
    .max(500),
  override: z.boolean().optional(),
});

/** Load a round to change its panels. Others changing the same round wait their turn. */
async function lockRound(roundId: string): Promise<AllocationData> {
  await db.select({ id: rounds.id }).from(rounds).where(eq(rounds.id, roundId)).for("update");
  return loadAllocationData(roundId);
}

async function writePanels(changes: PanelChange[], overridden: Set<string>) {
  const added = changes.flatMap((c) =>
    c.after
      .filter((s) => !c.before.some((b) => b.adjudicatorId === s.adjudicatorId))
      .map((s) => ({
        id: createId("asg"),
        debateId: c.debateId,
        adjudicatorId: s.adjudicatorId,
        role: s.role,
        overridden: overridden.has(`${c.debateId}|${s.adjudicatorId}`),
      }))
  );
  for (const c of changes) {
    const gone = c.before
      .filter((s) => !c.after.some((x) => x.adjudicatorId === s.adjudicatorId))
      .map((s) => s.adjudicatorId);
    if (gone.length > 0) {
      await db
        .delete(adjudicatorAssignments)
        .where(
          and(
            eq(adjudicatorAssignments.debateId, c.debateId),
            inArray(adjudicatorAssignments.adjudicatorId, gone)
          )
        );
    }
    for (const seat of c.after) {
      const old = c.before.find((s) => s.adjudicatorId === seat.adjudicatorId);
      if (!old || old.role === seat.role) continue;
      await db
        .update(adjudicatorAssignments)
        .set({ role: seat.role })
        .where(
          and(
            eq(adjudicatorAssignments.debateId, c.debateId),
            eq(adjudicatorAssignments.adjudicatorId, seat.adjudicatorId)
          )
        );
    }
  }
  if (added.length > 0) await db.insert(adjudicatorAssignments).values(added);
}

/**
 * Save the panels of one or more debates together, so a swap is never half done. Problems
 * such as being unavailable are refused unless an admin passes `override`.
 */
export const savePanels = action(atomic(async (input: z.infer<typeof saveSchema>) => {
  const ctx = await requireAllocator();
  const { roundId, changes, override } = saveSchema.parse(input);
  const data = await lockRound(roundId);
  const venueOf = new Map(data.venues.flatMap((v) => v.cells.map((c) => [c.debateId, v.id])));
  for (const c of changes) {
    if (venueOf.has(c.debateId)) requireVenue(ctx, venueOf.get(c.debateId));
  }

  const { error, warnings } = checkChanges(data, changes);
  if (error) throw new UserError(error);
  if (warnings.length > 0 && !(override && hasPermission(ctx, "admin:manage"))) {
    throw new UserError(warnings[0]!.text);
  }

  await writePanels(changes, new Set(warnings.map((w) => `${w.debateId}|${w.adjudicatorId}`)));
  await writeAudit({
    actorId: ctx.userId,
    action: warnings.length > 0 ? "adjudicator.assign_override" : "adjudicator.assign",
    entityType: changes.length === 1 ? "debate" : "round",
    entityId: changes.length === 1 ? changes[0]!.debateId : roundId,
    details: { changes, overridden: warnings.map((w) => w.text) },
  });
  revalidateAllocation(roundId);
}));

/** Fill every empty seat at a venue. Returns the changes, so they can be undone. */
export const autoAllocateVenue = action(atomic(async (params: { roundId: string; venueId: string }) => {
  const ctx = await requireAllocator();
  requireVenue(ctx, params.venueId);
  const data = await lockRound(params.roundId);
  const { changes, unfilled } = allocateVenue(data, params.venueId);

  if (changes.length > 0) {
    await writePanels(changes, new Set());
    await writeAudit({
      actorId: ctx.userId,
      action: "adjudicator.auto_allocate",
      entityType: "round",
      entityId: params.roundId,
      details: { venueId: params.venueId, debates: changes.length, unfilled },
    });
    revalidateAllocation(params.roundId);
  }
  return { changes, unfilled };
}));

/** A photo from toLogoPng, or null to go back to initials. Adjudicators may set their own. */
export const setAdjudicatorPhoto = action(atomic(async (id: string, photo: string | null) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  const profile = await db.query.adjudicatorProfiles.findFirst({
    where: (t, { eq: e }) => e(t.id, id),
  });
  if (!profile) throw new UserError("NOT_FOUND");
  if (ctx.status !== "active" || profile.userId !== ctx.userId) {
    requirePermission(ctx, "adjudicators:manage");
  }

  const image = pngDataUrl.nullable().parse(photo);
  if (image === null) {
    await db.delete(adjudicatorPhotos).where(eq(adjudicatorPhotos.adjudicatorId, id));
  } else {
    const values = { image: pngBase64(image), updatedAt: new Date() };
    await db
      .insert(adjudicatorPhotos)
      .values({ adjudicatorId: id, ...values })
      .onConflictDoUpdate({ target: adjudicatorPhotos.adjudicatorId, set: values });
  }
  await writeAudit({
    actorId: ctx.userId,
    action: "adjudicator.photo",
    entityType: "adjudicator_profile",
    entityId: id,
    details: { photo: image ? "uploaded" : "removed" },
  });
  revalidatePath("/admin/adjudicators");
  revalidatePath(`/admin/adjudicators/${id}`);
  revalidatePath("/adjudicator/profile");
}));
