import { hashPassword } from "better-auth/crypto";
import { db } from "@/db";
import {
  account,
  adjudicatorProfiles,
  institutionMemberships,
  user,
  userRoles,
} from "@/db/schema";
import { createId } from "@/lib/id";
import type { LoginMethod } from "@/lib/auth/login-method";
import { nextId } from "@/lib/next-id";
import type { AppRole } from "@/lib/permissions/types";

/** Create a user with a role, and a password if given. Call inside `atomic`. */
export async function insertAccount(data: {
  name: string;
  email: string;
  /** Google accounts can go without one. */
  password?: string;
  loginMethod?: LoginMethod;
  role: AppRole;
  institutionIds?: string[];
  /** Head adjudicators only; null = every venue. */
  venueId?: string | null;
}): Promise<string> {
  const userId = createId("usr");
  await db.insert(user).values({
    id: userId,
    name: data.name,
    email: data.email.toLowerCase(),
    emailVerified: true,
    status: "active",
    loginMethod: data.loginMethod ?? "manual",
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

  if (data.role === "coordinator") {
    for (const institutionId of data.institutionIds ?? []) {
      await db.insert(userRoles).values({
        id: createId("role"),
        userId,
        role: "coordinator",
        institutionId,
      });
      await db.insert(institutionMemberships).values({
        id: createId("mem"),
        userId,
        institutionId,
        permission: "coordinator",
      });
    }
    return userId;
  }

  await db.insert(userRoles).values({
    id: createId("role"),
    userId,
    role: data.role,
    venueId: data.role === "head_adjudicator" ? data.venueId || null : null,
  });
  if (data.role === "adjudicator") {
    await db.insert(adjudicatorProfiles).values({
      id: await nextId("adjudicator_profiles"),
      userId,
      active: true,
    });
  }
  return userId;
}
