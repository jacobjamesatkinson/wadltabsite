"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  competitions,
  type CompetitionConfig,
  divisions,
  rounds,
} from "@/db/schema";
import { action, UserError } from "@/lib/action";
import { writeAudit } from "@/lib/audit";
import { getAuthContext } from "@/lib/auth/session";
import { nextId } from "@/lib/next-id";
import { requirePermission } from "@/lib/permissions";

export const addRound = action(async (
  competitionId: string,
  name: string,
  number: number,
  startDate: string
) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "competitions:manage");

  const { requireMondayStart } = await import("@/lib/roster/dates");
  const monday = requireMondayStart(startDate);

  const id = await nextId("rounds");
  await db.insert(rounds).values({
    id,
    competitionId,
    name,
    number,
    date: monday,
  });
  await writeAudit({
    actorId: ctx.userId,
    action: "round.create",
    entityType: "round",
    entityId: id,
    details: { competitionId, name, number, startDate },
  });
  revalidatePath(`/admin/competitions/${competitionId}`);
  revalidatePath("/admin/settings/rounds");
  revalidatePath("/admin/rounds", "layout");
  revalidatePath("/admin");
  return { id };
});

/** Update the singleton site competition display name. */
export const updateSiteCompetitionName = action(async (name: string) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "competitions:manage");

  const trimmed = z
    .string()
    .min(2, "Enter a name of at least 2 characters")
    .max(200, "Keep the name to 200 characters")
    .parse(name.trim());
  const { ensureSiteCompetition } = await import("@/lib/competition");
  const competition = await ensureSiteCompetition();

  await db
    .update(competitions)
    .set({
      name: trimmed,
      updatedAt: new Date(),
    })
    .where(eq(competitions.id, competition.id));
  await writeAudit({
    actorId: ctx.userId,
    action: "competition.name",
    entityType: "competition",
    entityId: competition.id,
    details: { name: trimmed },
  });
  revalidatePath("/admin/settings");
  revalidatePath("/admin");
  revalidatePath("/");
});

export const deleteRound = action(async (roundId: string) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "competitions:manage");
  const round = await db.query.rounds.findFirst({
    where: (t, { eq: e }) => e(t.id, roundId),
  });
  if (!round) throw new UserError("NOT_FOUND");
  await db.delete(rounds).where(eq(rounds.id, roundId));
  await writeAudit({
    actorId: ctx.userId,
    action: "round.delete",
    entityType: "round",
    entityId: roundId,
    details: { competitionId: round.competitionId },
  });
  revalidatePath(`/admin/competitions/${round.competitionId}`);
  revalidatePath("/admin/settings/rounds");
  revalidatePath("/admin/rounds", "layout");
  revalidatePath("/admin");
});

export const updateRound = action(async (
  roundId: string,
  input: { name: string; number: number; date: string }
) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "competitions:manage");
  const round = await db.query.rounds.findFirst({
    where: (t, { eq: e }) => e(t.id, roundId),
  });
  if (!round) throw new UserError("NOT_FOUND");

  const { requireMondayStart } = await import("@/lib/roster/dates");
  const monday = requireMondayStart(input.date);

  await db
    .update(rounds)
    .set({
      name: input.name,
      number: input.number,
      date: monday,
    })
    .where(eq(rounds.id, roundId));

  await writeAudit({
    actorId: ctx.userId,
    action: "round.update",
    entityType: "round",
    entityId: roundId,
    details: input,
  });
  revalidatePath("/admin/settings/rounds");
  revalidatePath(`/admin/rounds/${roundId}/availability`);
  revalidatePath("/admin");
});

function normalizeChipColor(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const hex = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
  if (!/^#[0-9A-Fa-f]{3}([0-9A-Fa-f]{3})?$/.test(hex)) {
    throw new UserError("Chip colour must be a hex value like #3B82F6");
  }
  return hex.toUpperCase();
}

export const createDivision = action(async (input: {
  competitionId: string;
  name: string;
  sortOrder?: number;
  chipColor?: string | null;
}) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "competitions:manage");

  const existing = await db.query.divisions.findMany({
    where: (t, { eq: e }) => e(t.competitionId, input.competitionId),
  });
  const nextSort =
    input.sortOrder ??
    (existing.length
      ? Math.max(...existing.map((d) => d.sortOrder)) + 1
      : 0);

  const id = await nextId("divisions");
  const chipColor = normalizeChipColor(input.chipColor);
  await db.insert(divisions).values({
    id,
    competitionId: input.competitionId,
    name: input.name.trim(),
    sortOrder: nextSort,
    chipColor,
  });
  await writeAudit({
    actorId: ctx.userId,
    action: "division.create",
    entityType: "division",
    entityId: id,
    details: { ...input, sortOrder: nextSort, chipColor },
  });
  revalidatePath("/admin/settings/divisions");
  revalidatePath("/");
  return { id };
});

export const updateDivision = action(async (
  divisionId: string,
  input: {
    name?: string;
    sortOrder?: number;
    chipColor?: string | null;
  }
) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "competitions:manage");

  const division = await db.query.divisions.findFirst({
    where: (t, { eq: e }) => e(t.id, divisionId),
  });
  if (!division) throw new UserError("NOT_FOUND");

  const patch: {
    name?: string;
    sortOrder?: number;
    chipColor?: string | null;
  } = {};

  if (input.name !== undefined) {
    const name = input.name.trim();
    if (!name) throw new UserError("Division name required");
    patch.name = name;
  }
  if (input.sortOrder !== undefined) {
    if (!Number.isFinite(input.sortOrder)) {
      throw new UserError("Sort order must be a number");
    }
    patch.sortOrder = Math.trunc(input.sortOrder);
  }
  if (input.chipColor !== undefined) {
    patch.chipColor = normalizeChipColor(input.chipColor);
  }

  if (Object.keys(patch).length === 0) return;

  await db.update(divisions).set(patch).where(eq(divisions.id, divisionId));
  await writeAudit({
    actorId: ctx.userId,
    action: "division.update",
    entityType: "division",
    entityId: divisionId,
    details: patch,
  });
  revalidatePath("/admin/settings/divisions");
  revalidatePath("/");
});

export const deleteDivision = action(async (divisionId: string) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "competitions:manage");

  const division = await db.query.divisions.findFirst({
    where: (t, { eq: e }) => e(t.id, divisionId),
  });
  if (!division) throw new UserError("NOT_FOUND");

  const linkedTeam = await db.query.teams.findFirst({
    where: (t, { eq: e }) => e(t.divisionId, divisionId),
  });
  if (linkedTeam) {
    throw new UserError("Cannot delete a division that still has teams");
  }

  await db.delete(divisions).where(eq(divisions.id, divisionId));
  await writeAudit({
    actorId: ctx.userId,
    action: "division.delete",
    entityType: "division",
    entityId: divisionId,
  });
  revalidatePath("/admin/settings/divisions");
  revalidatePath("/");
});

export const updateCompetitionConfig = action(async (
  id: string,
  config: CompetitionConfig
) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "competitions:manage");
  await db
    .update(competitions)
    .set({ config, updatedAt: new Date() })
    .where(eq(competitions.id, id));
  await writeAudit({
    actorId: ctx.userId,
    action: "competition.config",
    entityType: "competition",
    entityId: id,
    details: config as unknown as Record<string, unknown>,
  });
  revalidatePath(`/admin/competitions/${id}`);
  revalidatePath("/admin/settings");
});
