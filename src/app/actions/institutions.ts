"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { atomic, db } from "@/db";
import { institutions } from "@/db/schema";
import { action, UserError } from "@/lib/action";
import { writeAudit } from "@/lib/audit";
import { getAuthContext } from "@/lib/auth/session";
import { createId } from "@/lib/id";
import { requirePermission } from "@/lib/permissions";

const schema = z.object({
  name: z.string().min(2, "Enter a name of at least 2 characters").max(200, "Keep the name to 200 characters"),
  shortName: z.string().min(1, "Enter a short name").max(32, "Keep the short name to 32 characters"),
});

export const createInstitution = action(atomic(async (input: z.infer<typeof schema>) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "institutions:manage");

  const data = schema.parse(input);
  const id = createId("inst");
  await db.insert(institutions).values({
    id,
    name: data.name,
    shortName: data.shortName.trim(),
  });
  await writeAudit({
    actorId: ctx.userId,
    action: "institution.create",
    entityType: "institution",
    entityId: id,
    details: data,
  });
  revalidatePath("/admin/institutions");
  return { id };
}));

export const updateInstitution = action(atomic(async (
  id: string,
  input: z.infer<typeof schema> & { status?: string }
) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "institutions:manage");

  const data = schema.extend({ status: z.string().optional() }).parse({ ...input, id });
  await db
    .update(institutions)
    .set({
      name: data.name,
      shortName: data.shortName.trim(),
      status: data.status ?? "active",
      updatedAt: new Date(),
    })
    .where(eq(institutions.id, id));
  await writeAudit({
    actorId: ctx.userId,
    action: "institution.update",
    entityType: "institution",
    entityId: id,
    details: data,
  });
  revalidatePath("/admin/institutions");
  revalidatePath(`/admin/institutions/${id}`);
}));

export const archiveInstitution = action(atomic(async (id: string) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "institutions:manage");

  await db
    .update(institutions)
    .set({ status: "archived", updatedAt: new Date() })
    .where(eq(institutions.id, id));
  await writeAudit({
    actorId: ctx.userId,
    action: "institution.archive",
    entityType: "institution",
    entityId: id,
  });
  revalidatePath("/admin/institutions");
  revalidatePath(`/admin/institutions/${id}`);
}));

export const deleteInstitutions = action(atomic(async (ids: string[]) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "institutions:manage");

  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return { deleted: 0 };

  for (const id of unique) {
    const linkedTeams = await db.query.teams.findFirst({
      where: (t, { eq: e }) => e(t.institutionId, id),
    });
    if (linkedTeams) {
      const inst = await db.query.institutions.findFirst({
        where: (t, { eq: e }) => e(t.id, id),
      });
      throw new UserError(
        `Cannot delete ${inst?.shortName ?? id} — it still has teams`
      );
    }
  }

  for (const id of unique) {
    await db.delete(institutions).where(eq(institutions.id, id));
    await writeAudit({
      actorId: ctx.userId,
      action: "institution.delete",
      entityType: "institution",
      entityId: id,
      details: { via: "bulk" },
    });
  }
  revalidatePath("/admin/institutions");
  return { deleted: unique.length };
}));
