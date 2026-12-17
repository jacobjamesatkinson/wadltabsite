"use server";

import { revalidatePath } from "next/cache";
import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { atomic, db } from "@/db";
import { invitations } from "@/db/schema";
import { insertAccount } from "@/lib/accounts";
import { appBaseUrl } from "@/lib/app-url";
import { writeAudit } from "@/lib/audit";
import { getAuthContext } from "@/lib/auth/session";
import { createId } from "@/lib/id";
import { requirePermission } from "@/lib/permissions";
import { generateRawToken, hashToken } from "@/lib/tokens";
import type { AppRole } from "@/lib/permissions/types";

export const createInvitation = atomic(async (input: {
  email: string;
  role: AppRole;
  institutionId?: string;
  competitionId?: string;
  venueId?: string;
}) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new Error("UNAUTHORIZED");
  requirePermission(ctx, "accounts:manage");

  const data = z
    .object({
      email: z.string().email(),
      role: z.enum(["admin", "coordinator", "adjudicator", "head_adjudicator"]),
      institutionId: z.string().optional(),
      competitionId: z.string().optional(),
      venueId: z.string().optional(),
    })
    .parse(input);
  const email = data.email.toLowerCase();

  if (data.role === "coordinator" && !data.institutionId) {
    throw new Error("Choose an institution for a coordinator");
  }
  const existingUser = await db.query.user.findFirst({
    where: (t, { eq: e }) => e(t.email, email),
  });
  if (existingUser) {
    throw new Error("That email already has an account — add the role under Manage");
  }

  const raw = generateRawToken();
  const id = createId("inv");
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 14);

  await db.insert(invitations).values({
    id,
    email,
    role: data.role,
    institutionId: data.institutionId,
    competitionId: data.competitionId,
    venueId: data.role === "head_adjudicator" ? data.venueId || null : null,
    tokenHash: hashToken(raw),
    invitedBy: ctx.userId,
    expiresAt,
  });

  await writeAudit({
    actorId: ctx.userId,
    action: "invitation.create",
    entityType: "invitation",
    entityId: id,
    details: { email: data.email, role: data.role },
  });

  revalidatePath("/admin/accounts");
  return { id, inviteUrl: `${appBaseUrl()}/login?invite=${raw}` };
});

const acceptSchema = z.object({
  token: z.string().min(1),
  name: z.string().trim().min(1, "Enter your name"),
  password: z.string().min(8, "Use at least 8 characters").max(128),
});

/** Public: create the invited account. The unguessable token is the authorisation. */
export const acceptInvitation = atomic(async (
  input: z.infer<typeof acceptSchema>
): Promise<{ email: string } | { error: string }> => {
  const parsed = acceptSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form and try again" };
  }
  const { token, name, password } = parsed.data;

  const usable = and(
    eq(invitations.tokenHash, hashToken(token)),
    isNull(invitations.acceptedAt),
    gt(invitations.expiresAt, new Date())
  );
  const [pending] = await db.select().from(invitations).where(usable);
  if (!pending) return { error: "This invitation has expired or was already used" };

  const taken = await db.query.user.findFirst({
    where: (t, { eq: e }) => e(t.email, pending.email),
  });
  if (taken) return { error: "That email already has an account — sign in instead" };

  // Claim it in the same statement that checks it, so a link works once.
  const [invitation] = await db
    .update(invitations)
    .set({ acceptedAt: new Date() })
    .where(usable)
    .returning();
  if (!invitation) return { error: "This invitation has expired or was already used" };

  const userId = await insertAccount({
    name,
    email: invitation.email,
    password,
    role: invitation.role,
    institutionIds: invitation.institutionId ? [invitation.institutionId] : [],
    venueId: invitation.venueId,
  });
  await writeAudit({
    actorId: userId,
    action: "invitation.accept",
    entityType: "invitation",
    entityId: invitation.id,
    details: { email: invitation.email, role: invitation.role },
  });
  revalidatePath("/admin/accounts");
  return { email: invitation.email };
});
