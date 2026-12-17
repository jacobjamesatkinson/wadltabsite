"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { atomic, db } from "@/db";
import { postponementRequests } from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { getAuthContext } from "@/lib/auth/session";
import { createId } from "@/lib/id";
import {
  canAccessInstitution,
  hasPermission,
  requirePermission,
} from "@/lib/permissions";

export const requestPostponement = atomic(async (debateId: string, reason: string) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new Error("UNAUTHORIZED");
  requirePermission(ctx, "postponements:request");

  const data = z
    .object({ debateId: z.string(), reason: z.string().min(3) })
    .parse({ debateId, reason });

  const debate = await db.query.debates.findFirst({
    where: (t, { eq: e }) => e(t.id, data.debateId),
  });
  if (!debate) throw new Error("NOT_FOUND");

  const teamIds = [debate.affirmativeTeamId, debate.negativeTeamId].filter(Boolean) as string[];
  const teamRows = await db.query.teams.findMany({
    where: (t, { inArray }) => inArray(t.id, teamIds),
  });
  const own = teamRows.find((t) => canAccessInstitution(ctx, t.institutionId));
  if (!own && !hasPermission(ctx, "admin:manage")) throw new Error("FORBIDDEN");

  const institutionId =
    own?.institutionId ?? teamRows.find((t) => t.institutionId)?.institutionId;
  if (!institutionId) throw new Error("Team has no institution for postponement");

  const id = createId("pp");
  await db.insert(postponementRequests).values({
    id,
    debateId: data.debateId,
    requestedBy: ctx.userId,
    institutionId,
    reason: data.reason,
    status: "pending",
  });
  await writeAudit({
    actorId: ctx.userId,
    action: "postponement.request",
    entityType: "postponement_request",
    entityId: id,
    details: data,
  });
  revalidatePath("/coordinator/postponements");
  revalidatePath("/admin/postponements");
  return { id };
});

export const decidePostponement = atomic(async (
  id: string,
  status: "approved" | "rejected",
  notes?: string
) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new Error("UNAUTHORIZED");
  requirePermission(ctx, "postponements:review");

  const data = z
    .object({
      status: z.enum(["approved", "rejected"]),
      notes: z.string().trim().max(1000).optional(),
    })
    .parse({ status, notes });

  const decided = await db
    .update(postponementRequests)
    .set({
      status: data.status,
      decisionNotes: data.notes || null,
      decidedBy: ctx.userId,
      decidedAt: new Date(),
    })
    .where(
      and(eq(postponementRequests.id, id), eq(postponementRequests.status, "pending"))
    )
    .returning();
  if (decided.length === 0) throw new Error("This request was already decided");

  // Does NOT auto-mutate the draw — admin must adjust manually
  await writeAudit({
    actorId: ctx.userId,
    action: "postponement.decide",
    entityType: "postponement_request",
    entityId: id,
    details: data,
  });
  revalidatePath("/coordinator/postponements");
  revalidatePath("/admin/postponements");
});
