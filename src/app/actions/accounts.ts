"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { hashPassword } from "better-auth/crypto";
import { atomic, db } from "@/db";
import {
  account,
  adjudicatorProfiles,
  institutionMemberships,
  invitations,
  user,
  userRoles,
} from "@/db/schema";
import { action, UserError } from "@/lib/action";
import { writeAudit } from "@/lib/audit";
import { LOGIN_METHODS, type LoginMethod } from "@/lib/auth/login-method";
import { googleEnabled } from "@/lib/auth/server";
import { getAuthContext } from "@/lib/auth/session";
import { insertAccount } from "@/lib/accounts";
import { createId } from "@/lib/id";
import { nextId } from "@/lib/next-id";
import { requirePermission } from "@/lib/permissions";
import type { AppRole } from "@/lib/permissions/types";

const GOOGLE_OFF = "Google sign-in is not set up on this server";

const createUserSchema = z.object({
  name: z.string().min(1, "Enter a name"),
  email: z.string().email("Enter a valid email address"),
  loginMethod: z.enum(LOGIN_METHODS).optional().default("manual"),
  /** Manual accounts need one; Google accounts do not. */
  password: z.string().min(8, "Use at least 8 characters for the password").optional(),
  role: z.enum(["admin", "coordinator", "adjudicator", "head_adjudicator"]),
  institutionIds: z.array(z.string()).optional().default([]),
  venueId: z.string().nullable().optional(),
});

async function upsertCredentialPassword(userId: string, password: string) {
  const hashed = await hashPassword(password);
  const existing = await db.query.account.findFirst({
    where: (t, { and: a, eq: e }) =>
      a(e(t.userId, userId), e(t.providerId, "credential")),
  });
  if (existing) {
    await db
      .update(account)
      .set({ password: hashed, updatedAt: new Date() })
      .where(eq(account.id, existing.id));
  } else {
    await db.insert(account).values({
      id: createId("acc"),
      accountId: userId,
      providerId: "credential",
      userId,
      password: hashed,
    });
  }
}

export const createAccount = action(atomic(async (input: z.input<typeof createUserSchema>) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "accounts:manage");
  const data = createUserSchema.parse(input);
  if (data.loginMethod === "manual" && !data.password) throw new UserError("Enter a password");
  if (data.loginMethod === "google" && !googleEnabled) throw new UserError(GOOGLE_OFF);

  if (data.role === "coordinator" && data.institutionIds.length === 0) {
    throw new UserError("Assign at least one institution for a coordinator");
  }

  const existing = await db.query.user.findFirst({
    where: (t, { eq: e }) => e(t.email, data.email.toLowerCase()),
  });
  if (existing) throw new UserError("A user with that email already exists");

  const userId = await insertAccount(data);

  await writeAudit({
    actorId: ctx.userId,
    action: "account.create",
    entityType: "user",
    entityId: userId,
    details: { email: data.email, loginMethod: data.loginMethod, role: data.role, institutionIds: data.institutionIds, venueId: data.venueId },
  });
  revalidatePath("/admin/accounts");
  revalidatePath("/admin/adjudicators");
  revalidatePath("/admin/institutions");
  for (const institutionId of data.institutionIds) {
    revalidatePath(`/admin/institutions/${institutionId}`);
  }
  return { id: userId };
}));

export const setUserPassword = action(atomic(async (userId: string, password: string) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "accounts:manage");
  const data = z.object({ password: z.string().min(8, "Use at least 8 characters for the password") }).parse({ password });
  const existing = await db.query.user.findFirst({
    where: (t, { eq: e }) => e(t.id, userId),
  });
  if (!existing) throw new UserError("NOT_FOUND");
  await upsertCredentialPassword(userId, data.password);
  await writeAudit({
    actorId: ctx.userId,
    action: "account.password_set",
    entityType: "user",
    entityId: userId,
  });
  revalidatePath("/admin/accounts");
}));

export const updateUserStatus = action(atomic(async (userId: string, status: "active" | "disabled") => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "accounts:manage");
  await db
    .update(user)
    .set({ status, updatedAt: new Date() })
    .where(eq(user.id, userId));
  await writeAudit({
    actorId: ctx.userId,
    action: "account.status",
    entityType: "user",
    entityId: userId,
    details: { status },
  });
  revalidatePath("/admin/accounts");
}));

export const updateUserProfile = action(atomic(async (
  userId: string,
  input: { name: string; email: string; loginMethod: LoginMethod }
) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "accounts:manage");
  const data = z
    .object({
      name: z.string().min(1, "Enter a name"),
      email: z.string().email("Enter a valid email address"),
      loginMethod: z.enum(LOGIN_METHODS),
    })
    .parse(input);
  if (data.loginMethod === "google" && !googleEnabled) {
    const existing = await db.query.user.findFirst({ where: (t, { eq: e }) => e(t.id, userId) });
    if (existing?.loginMethod !== "google") throw new UserError(GOOGLE_OFF);
  }
  await db
    .update(user)
    .set({
      name: data.name,
      email: data.email.toLowerCase(),
      loginMethod: data.loginMethod,
      updatedAt: new Date(),
    })
    .where(eq(user.id, userId));
  await writeAudit({
    actorId: ctx.userId,
    action: "account.update",
    entityType: "user",
    entityId: userId,
    details: data,
  });
  revalidatePath("/admin/accounts");
}));

const assignCoordinatorInstitutionInner = atomic(async (
  userId: string,
  institutionId: string
) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "accounts:manage");

  const target = await db.query.user.findFirst({
    where: (t, { eq: e }) => e(t.id, userId),
  });
  if (!target) throw new UserError("NOT_FOUND");

  const existingRole = await db.query.userRoles.findFirst({
    where: (t, { and: a, eq: e }) =>
      a(e(t.userId, userId), e(t.role, "coordinator"), e(t.institutionId, institutionId)),
  });
  if (!existingRole) {
    await db.insert(userRoles).values({
      id: createId("role"),
      userId,
      role: "coordinator",
      institutionId,
    });
  }

  const existingMembership = await db.query.institutionMemberships.findFirst({
    where: (t, { and: a, eq: e }) =>
      a(e(t.userId, userId), e(t.institutionId, institutionId)),
  });
  if (!existingMembership) {
    await db.insert(institutionMemberships).values({
      id: createId("mem"),
      userId,
      institutionId,
      permission: "coordinator",
    });
  }

  await writeAudit({
    actorId: ctx.userId,
    action: "account.assign_institution",
    entityType: "user",
    entityId: userId,
    details: { institutionId },
  });
  revalidatePath("/admin/accounts");
  revalidatePath("/admin/institutions");
  revalidatePath(`/admin/institutions/${institutionId}`);
});
export const assignCoordinatorInstitution = action(assignCoordinatorInstitutionInner);

export const removeCoordinatorInstitution = action(atomic(async (
  userId: string,
  institutionId: string
) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "accounts:manage");

  await db
    .delete(userRoles)
    .where(
      and(
        eq(userRoles.userId, userId),
        eq(userRoles.role, "coordinator"),
        eq(userRoles.institutionId, institutionId)
      )
    );
  await db
    .delete(institutionMemberships)
    .where(
      and(
        eq(institutionMemberships.userId, userId),
        eq(institutionMemberships.institutionId, institutionId)
      )
    );

  await writeAudit({
    actorId: ctx.userId,
    action: "account.unassign_institution",
    entityType: "user",
    entityId: userId,
    details: { institutionId },
  });
  revalidatePath("/admin/accounts");
  revalidatePath("/admin/institutions");
  revalidatePath(`/admin/institutions/${institutionId}`);
}));

export const addUserRole = action(atomic(async (
  userId: string,
  role: AppRole,
  institutionId?: string,
  /** Head adjudicators only; omit for every venue. */
  venueId?: string
) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "accounts:manage");

  if (role === "coordinator") {
    if (!institutionId) throw new UserError("Institution required for coordinator");
    await assignCoordinatorInstitutionInner(userId, institutionId);
    return;
  }

  const roleVenueId = role === "head_adjudicator" ? venueId || null : null;
  const held = await db.query.userRoles.findMany({
    where: (t, { and: a, eq: e }) => a(e(t.userId, userId), e(t.role, role)),
  });
  if (roleVenueId && held.some((r) => !r.venueId)) {
    throw new UserError("Already covers every venue — remove that role before limiting to one");
  }
  if (!held.some((r) => r.venueId === roleVenueId)) {
    await db.insert(userRoles).values({
      id: createId("role"),
      userId,
      role,
      venueId: roleVenueId,
    });
  }
  if (role === "adjudicator") {
    const profile = await db.query.adjudicatorProfiles.findFirst({
      where: (t, { eq: e }) => e(t.userId, userId),
    });
    if (!profile) {
      await db.insert(adjudicatorProfiles).values({
        id: await nextId("adjudicator_profiles"),
        userId,
        active: true,
      });
    }
  }
  await writeAudit({
    actorId: ctx.userId,
    action: "account.role_add",
    entityType: "user",
    entityId: userId,
    details: { role, institutionId, venueId: roleVenueId },
  });
  revalidatePath("/admin/accounts");
  revalidatePath("/admin/adjudicators");
}));

export const removeUserRole = action(atomic(async (roleId: string) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "accounts:manage");
  const role = await db.query.userRoles.findFirst({
    where: (t, { eq: e }) => e(t.id, roleId),
  });
  if (!role) throw new UserError("NOT_FOUND");
  await db.delete(userRoles).where(eq(userRoles.id, roleId));
  if (role.role === "coordinator" && role.institutionId) {
    await db
      .delete(institutionMemberships)
      .where(
        and(
          eq(institutionMemberships.userId, role.userId),
          eq(institutionMemberships.institutionId, role.institutionId)
        )
      );
  }
  await writeAudit({
    actorId: ctx.userId,
    action: "account.role_remove",
    entityType: "user_role",
    entityId: roleId,
    details: { userId: role.userId, role: role.role },
  });
  revalidatePath("/admin/accounts");
}));

export const deleteAccount = action(atomic(async (userId: string) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "accounts:manage");
  if (userId === ctx.userId) throw new UserError("Cannot delete your own account");

  await db.delete(adjudicatorProfiles).where(eq(adjudicatorProfiles.userId, userId));
  await db.delete(institutionMemberships).where(eq(institutionMemberships.userId, userId));
  await db.delete(userRoles).where(eq(userRoles.userId, userId));
  await db.delete(account).where(eq(account.userId, userId));
  await db.delete(user).where(eq(user.id, userId));
  await writeAudit({
    actorId: ctx.userId,
    action: "account.delete",
    entityType: "user",
    entityId: userId,
  });
  revalidatePath("/admin/accounts");
  revalidatePath("/admin/adjudicators");
}));

export const deleteInvitation = action(atomic(async (id: string) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "accounts:manage");
  await db.delete(invitations).where(eq(invitations.id, id));
  await writeAudit({
    actorId: ctx.userId,
    action: "invitation.delete",
    entityType: "invitation",
    entityId: id,
  });
  revalidatePath("/admin/accounts");
}));
