"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { atomic, db } from "@/db";
import {
  ballots,
  byes,
  debates,
  speakerDeletionRequests,
  speakerScores,
  speakers,
  teamAccessTokens,
  teams,
} from "@/db/schema";
import { action, UserError } from "@/lib/action";
import { writeAudit } from "@/lib/audit";
import { appBaseUrl } from "@/lib/app-url";
import { getAuthContext } from "@/lib/auth/session";
import { createId } from "@/lib/id";
import { nextId } from "@/lib/next-id";
import {
  canAccessInstitution,
  requirePermission,
  hasPermission,
} from "@/lib/permissions";
import { speakersClashOnBallot } from "@/lib/speakers/merge";
import { buildTeamIdentifier } from "@/lib/teams/display-name";
import {
  generateRawToken,
  hashToken,
  isSealed,
  openToken,
  sealToken,
  tokenPrefix,
} from "@/lib/tokens";

const teamSchema = z.object({
  competitionId: z.string(),
  institutionId: z.string().nullable().optional(),
  divisionId: z.string().optional().nullable(),
  venueId: z.string().nullable().optional(),
  timeslotId: z.string().nullable().optional(),
  name: z.string().min(1, "Enter a name"),
  status: z.string().optional(),
});

async function resolveTeamFields(data: z.infer<typeof teamSchema>) {
  const institutionId = data.institutionId || null;
  let institution: { shortName: string } | null = null;
  if (institutionId) {
    institution =
      (await db.query.institutions.findFirst({
        where: (t, { eq: e }) => e(t.id, institutionId),
        columns: { shortName: true },
      })) ?? null;
    if (!institution) throw new UserError("Institution not found");
    if (!/^\d+$/.test(data.name.trim())) {
      throw new UserError("Institution teams use a numeric team number (e.g. 1)");
    }
  }
  const name = data.name.trim();
  const identifier = buildTeamIdentifier(name, institution);
  return { institutionId, name, identifier };
}

function assertTeamAccess(
  ctx: NonNullable<Awaited<ReturnType<typeof getAuthContext>>>,
  institutionId: string | null
) {
  if (hasPermission(ctx, "teams:manage_all")) return;
  if (!hasPermission(ctx, "teams:manage_own")) throw new UserError("FORBIDDEN");
  if (!institutionId) throw new UserError("FORBIDDEN");
  if (!canAccessInstitution(ctx, institutionId)) throw new UserError("FORBIDDEN");
}

export const updateTeam = action(atomic(async (id: string, input: z.infer<typeof teamSchema>) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  const data = teamSchema.parse(input);

  const team = await db.query.teams.findFirst({
    where: (t, { eq: e }) => e(t.id, id),
  });
  if (!team) throw new UserError("NOT_FOUND");

  assertTeamAccess(ctx, team.institutionId);
  const fields = await resolveTeamFields(data);
  assertTeamAccess(ctx, fields.institutionId);

  // Division is permanent after creation — ignore any attempted change.
  await db
    .update(teams)
    .set({
      competitionId: data.competitionId,
      institutionId: fields.institutionId,
      venueId: data.venueId ?? null,
      timeslotId: data.timeslotId ?? null,
      name: fields.name,
      identifier: fields.identifier,
      status: data.status ?? team.status,
      updatedAt: new Date(),
    })
    .where(eq(teams.id, id));
  await writeAudit({
    actorId: ctx.userId,
    action: "team.update",
    entityType: "team",
    entityId: id,
    details: {
      ...data,
      ...fields,
      divisionId: team.divisionId,
    },
  });
  revalidatePath("/admin/teams");
  revalidatePath(`/admin/teams/${id}`);
  revalidatePath("/coordinator/teams");
  revalidatePath("/");
}));

async function purgeTeam(id: string) {
  await db
    .update(ballots)
    .set({ winnerTeamId: null })
    .where(eq(ballots.winnerTeamId, id));
  await db
    .update(debates)
    .set({ affirmativeTeamId: null })
    .where(eq(debates.affirmativeTeamId, id));
  await db
    .update(debates)
    .set({ negativeTeamId: null })
    .where(eq(debates.negativeTeamId, id));
  await db.delete(byes).where(eq(byes.teamId, id));
  await db.delete(speakers).where(eq(speakers.teamId, id));
  await db.delete(teamAccessTokens).where(eq(teamAccessTokens.teamId, id));
  await db.delete(teams).where(eq(teams.id, id));
}

export const deleteTeams = action(atomic(async (ids: string[]) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");

  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return { deleted: 0 };

  let deleted = 0;
  for (const id of unique) {
    const team = await db.query.teams.findFirst({
      where: (t, { eq: e }) => e(t.id, id),
    });
    if (!team) continue;
    assertTeamAccess(ctx, team.institutionId);
    await purgeTeam(id);
    await writeAudit({
      actorId: ctx.userId,
      action: "team.delete",
      entityType: "team",
      entityId: id,
      details: { via: "bulk" },
    });
    deleted += 1;
  }
  if (deleted === 0) {
    throw new UserError("No teams were deleted — selection may be stale");
  }
  revalidatePath("/admin/teams");
  revalidatePath("/coordinator/teams");
  return { deleted };
}));

export const createTeam = action(atomic(async (input: z.infer<typeof teamSchema>) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  const data = teamSchema.parse(input);
  if (!data.divisionId) throw new UserError("Division is required");
  const fields = await resolveTeamFields(data);
  assertTeamAccess(ctx, fields.institutionId);

  const division = await db.query.divisions.findFirst({
    where: (t, { eq: e }) => e(t.id, data.divisionId!),
  });
  if (!division || division.competitionId !== data.competitionId) {
    throw new UserError("Invalid division");
  }

  const id = await nextId("teams");
  await db.insert(teams).values({
    id,
    competitionId: data.competitionId,
    institutionId: fields.institutionId,
    divisionId: data.divisionId,
    venueId: data.venueId ?? null,
    timeslotId: data.timeslotId ?? null,
    name: fields.name,
    identifier: fields.identifier,
  });
  await writeAudit({
    actorId: ctx.userId,
    action: "team.create",
    entityType: "team",
    entityId: id,
    details: { ...data, ...fields },
  });
  revalidatePath("/admin/teams");
  revalidatePath("/coordinator/teams");
  if (fields.institutionId) {
    revalidatePath(`/admin/institutions/${fields.institutionId}`);
  }
  return { id };
}));

export const addSpeaker = action(atomic(async (teamId: string, name: string) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");

  const team = await db.query.teams.findFirst({
    where: (t, { eq: e }) => e(t.id, teamId),
  });
  if (!team) throw new UserError("NOT_FOUND");
  assertTeamAccess(ctx, team.institutionId);

  const trimmed = name.trim();
  if (!trimmed) throw new UserError("Speaker name required");

  const id = await nextId("speakers");
  await db.insert(speakers).values({ id, teamId, name: trimmed });
  await writeAudit({
    actorId: ctx.userId,
    action: "speaker.create",
    entityType: "speaker",
    entityId: id,
    details: { teamId, name: trimmed },
  });
  revalidatePath("/admin/teams");
  revalidatePath(`/admin/teams/${teamId}`);
  revalidatePath("/coordinator/teams");
  return { id };
}));

export const removeSpeaker = action(atomic(async (speakerId: string) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");

  const speaker = await db.query.speakers.findFirst({
    where: (t, { eq: e }) => e(t.id, speakerId),
  });
  if (!speaker) throw new UserError("NOT_FOUND");
  const team = await db.query.teams.findFirst({
    where: (t, { eq: e }) => e(t.id, speaker.teamId),
  });
  if (!team) throw new UserError("NOT_FOUND");
  assertTeamAccess(ctx, team.institutionId);

  await db.delete(speakers).where(eq(speakers.id, speakerId));
  await writeAudit({
    actorId: ctx.userId,
    action: "speaker.delete",
    entityType: "speaker",
    entityId: speakerId,
  });
  revalidatePath("/admin/teams");
  revalidatePath(`/admin/teams/${team.id}`);
  revalidatePath("/coordinator/teams");
}));

/** Combine two speaker records on one team, keeping the chosen name. */
export const mergeSpeakers = action(atomic(async (input: {
  teamId: string;
  speakerIds: [string, string];
  name: string;
}) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");

  const team = await db.query.teams.findFirst({
    where: (t, { eq: e }) => e(t.id, input.teamId),
  });
  if (!team) throw new UserError("NOT_FOUND");
  assertTeamAccess(ctx, team.institutionId);

  const name = input.name.trim();
  if (!name) throw new UserError("Enter the correct speaker name");
  const [firstId, secondId] = input.speakerIds;
  if (!firstId || !secondId || firstId === secondId) {
    throw new UserError("Choose two different speakers");
  }

  const rows = await db
    .select()
    .from(speakers)
    .where(and(eq(speakers.teamId, team.id), inArray(speakers.id, [firstId, secondId])));
  if (rows.length !== 2) throw new UserError("NOT_FOUND");

  const scoreRows = await db
    .select({
      ballotId: speakerScores.ballotId,
      speakerId: speakerScores.speakerId,
      ghost: speakerScores.ghost,
      discarded: ballots.discarded,
    })
    .from(speakerScores)
    .innerJoin(ballots, eq(ballots.id, speakerScores.ballotId))
    .where(inArray(speakerScores.speakerId, [firstId, secondId]));
  if (
    speakersClashOnBallot(
      scoreRows.filter((row) => !row.discarded),
      firstId,
      secondId
    )
  ) {
    throw new UserError(
      "These speakers both spoke on the same ballot, and neither speech was marked as a duplicate"
    );
  }

  const keep = rows.find((row) => row.name === name) ?? rows.find((row) => row.id === firstId)!;
  const drop = rows.find((row) => row.id !== keep.id)!;

  await db
    .update(speakerScores)
    .set({ speakerId: keep.id })
    .where(eq(speakerScores.speakerId, drop.id));
  if (keep.name !== name) {
    await db.update(speakers).set({ name }).where(eq(speakers.id, keep.id));
  }
  await db.delete(speakers).where(eq(speakers.id, drop.id));
  await writeAudit({
    actorId: ctx.userId,
    action: "speaker.merge",
    entityType: "speaker",
    entityId: keep.id,
    details: { teamId: team.id, kept: keep.id, merged: drop.id, name },
  });
  revalidatePath("/admin/teams");
  revalidatePath(`/admin/teams/${team.id}`);
  revalidatePath("/admin/records/teams");
  revalidatePath("/admin/records/speakers");
  revalidatePath("/coordinator/teams");
  revalidatePath(`/coordinator/teams/${team.id}`);
  return { id: keep.id };
}));

async function assertCanManageTeamTokens(teamId: string) {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");

  const team = await db.query.teams.findFirst({
    where: (t, { eq: e }) => e(t.id, teamId),
  });
  if (!team) throw new UserError("NOT_FOUND");
  assertTeamAccess(ctx, team.institutionId);
  return { ctx, team };
}

/** Return the existing active private URL, or create one if none exists. */
const getOrCreateTeamAccessLinkInner = atomic(async (
  teamId: string,
  canEditSpeakers: boolean = true
): Promise<{ url: string; rawToken: string; created: boolean }> => {
  const { ctx } = await assertCanManageTeamTokens(teamId);

  const [existing] = await db
    .select()
    .from(teamAccessTokens)
    .where(
      and(eq(teamAccessTokens.teamId, teamId), isNull(teamAccessTokens.revokedAt))
    )
    .limit(1);

  const existingToken = openToken(existing?.accessToken ?? null);
  if (existingToken) {
    return {
      url: `${appBaseUrl()}/team/${existingToken}`,
      rawToken: existingToken,
      created: false,
    };
  }

  if (existing) {
    await db
      .update(teamAccessTokens)
      .set({ revokedAt: new Date() })
      .where(eq(teamAccessTokens.id, existing.id));
  }

  const raw = generateRawToken();
  const id = createId("tok");
  await db.insert(teamAccessTokens).values({
    id,
    teamId,
    tokenHash: hashToken(raw),
    tokenPrefix: tokenPrefix(raw),
    accessToken: sealToken(raw),
    canEditSpeakers,
    createdBy: ctx.userId,
  });
  await writeAudit({
    actorId: ctx.userId,
    action: "team_token.create",
    entityType: "team_access_token",
    entityId: id,
    details: { teamId, canEditSpeakers },
  });
  revalidatePath(`/admin/teams/${teamId}`);
  return {
    url: `${appBaseUrl()}/team/${raw}`,
    rawToken: raw,
    created: true,
  };
});
export const getOrCreateTeamAccessLink = action(getOrCreateTeamAccessLinkInner);

/** Create private URLs for every team that does not already have an active link. */
export const generateAllTeamAccessLinks = action(atomic(async (): Promise<{
  created: number;
  existing: number;
  total: number;
}> => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "teams:manage_all");

  const active = await db
    .select()
    .from(teamAccessTokens)
    .where(isNull(teamAccessTokens.revokedAt));
  const linked = new Set(active.map((t) => t.teamId));

  // Encrypt links saved before encryption was added.
  for (const token of await db.select().from(teamAccessTokens)) {
    if (!token.accessToken || isSealed(token.accessToken)) continue;
    await db
      .update(teamAccessTokens)
      .set({ accessToken: sealToken(token.accessToken) })
      .where(eq(teamAccessTokens.id, token.id));
  }

  const allTeams = await db.select({ id: teams.id }).from(teams);
  let created = 0;
  let existing = 0;
  for (const team of allTeams) {
    // Skip any active link, even one we can no longer display: teams may be using it.
    if (linked.has(team.id)) {
      existing += 1;
      continue;
    }
    await getOrCreateTeamAccessLinkInner(team.id, true);
    created += 1;
  }

  await writeAudit({
    actorId: ctx.userId,
    action: "team_token.generate_all",
    entityType: "team_access_token",
    entityId: "bulk",
    details: { created, existing, total: allTeams.length },
  });
  revalidatePath("/admin/teams");
  revalidatePath("/admin/settings");
  return { created, existing, total: allTeams.length };
}));

/** Explicitly revoke the current link and issue a new one. */
export const regenerateTeamAccessLink = action(atomic(async (
  teamId: string,
  canEditSpeakers: boolean = true
): Promise<{ url: string; rawToken: string }> => {
  const { ctx } = await assertCanManageTeamTokens(teamId);

  await db
    .update(teamAccessTokens)
    .set({ revokedAt: new Date() })
    .where(eq(teamAccessTokens.teamId, teamId));

  const raw = generateRawToken();
  const id = createId("tok");
  await db.insert(teamAccessTokens).values({
    id,
    teamId,
    tokenHash: hashToken(raw),
    tokenPrefix: tokenPrefix(raw),
    accessToken: sealToken(raw),
    canEditSpeakers,
    createdBy: ctx.userId,
  });
  await writeAudit({
    actorId: ctx.userId,
    action: "team_token.regenerate",
    entityType: "team_access_token",
    entityId: id,
    details: { teamId, canEditSpeakers },
  });
  revalidatePath(`/admin/teams/${teamId}`);
  return {
    url: `${appBaseUrl()}/team/${raw}`,
    rawToken: raw,
  };
}));

function revalidateTeamPortal(rawToken: string, teamId: string) {
  revalidatePath(`/team/${rawToken}`);
  revalidatePath(`/team/${rawToken}/draw`);
  revalidatePath(`/team/${rawToken}/speakers`);
  revalidatePath(`/team/${rawToken}/results`);
  revalidatePath(`/admin/teams/${teamId}`);
}

export const studentAddSpeaker = action(atomic(async (rawToken: string, name: string) => {
  const token = await db.query.teamAccessTokens.findFirst({
    where: (t, { eq: e }) => e(t.tokenHash, hashToken(rawToken)),
  });
  if (!token || token.revokedAt) throw new UserError("INVALID_TOKEN");
  if (!token.canEditSpeakers) throw new UserError("FORBIDDEN");

  const trimmed = name.trim();
  if (!trimmed) throw new UserError("Speaker name required");

  const id = await nextId("speakers");
  await db.insert(speakers).values({ id, teamId: token.teamId, name: trimmed });
  await writeAudit({
    action: "speaker.create.student",
    entityType: "speaker",
    entityId: id,
    details: { teamId: token.teamId, via: "token" },
  });
  revalidateTeamPortal(rawToken, token.teamId);
  return { id };
}));

/**
 * Remove a speaker immediately if they have never appeared on a ballot.
 * Otherwise create a pending deletion request for admin approval.
 */
export const studentRemoveOrRequestSpeakerDeletion = action(atomic(async (
  rawToken: string,
  speakerId: string
): Promise<{ mode: "deleted" | "requested" }> => {
  const token = await db.query.teamAccessTokens.findFirst({
    where: (t, { eq: e }) => e(t.tokenHash, hashToken(rawToken)),
  });
  if (!token || token.revokedAt) throw new UserError("INVALID_TOKEN");
  if (!token.canEditSpeakers) throw new UserError("FORBIDDEN");

  const speaker = await db.query.speakers.findFirst({
    where: (t, { eq: e }) => e(t.id, speakerId),
  });
  if (!speaker || speaker.teamId !== token.teamId) throw new UserError("FORBIDDEN");

  const [onBallot] = await db
    .select({ id: speakerScores.id })
    .from(speakerScores)
    .where(eq(speakerScores.speakerId, speakerId))
    .limit(1);

  if (!onBallot) {
    await db
      .delete(speakerDeletionRequests)
      .where(eq(speakerDeletionRequests.speakerId, speakerId));
    await db.delete(speakers).where(eq(speakers.id, speakerId));
    await writeAudit({
      action: "speaker.delete.student",
      entityType: "speaker",
      entityId: speakerId,
      details: { teamId: token.teamId, via: "token" },
    });
    revalidateTeamPortal(rawToken, token.teamId);
    return { mode: "deleted" };
  }

  const [existing] = await db
    .select()
    .from(speakerDeletionRequests)
    .where(
      and(
        eq(speakerDeletionRequests.speakerId, speakerId),
        eq(speakerDeletionRequests.status, "pending")
      )
    )
    .limit(1);
  if (existing) {
    throw new UserError("A deletion request is already pending for this speaker");
  }

  const id = createId("sdel");
  await db.insert(speakerDeletionRequests).values({
    id,
    speakerId,
    teamId: token.teamId,
    status: "pending",
  });
  await writeAudit({
    action: "speaker.delete.request",
    entityType: "speaker_deletion_request",
    entityId: id,
    details: { teamId: token.teamId, speakerId, via: "token" },
  });
  revalidateTeamPortal(rawToken, token.teamId);
  return { mode: "requested" };
}));

export const approveSpeakerDeletion = action(atomic(async (requestId: string) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "teams:manage_all");

  const request = await db.query.speakerDeletionRequests.findFirst({
    where: (t, { eq: e }) => e(t.id, requestId),
  });
  if (!request) throw new UserError("NOT_FOUND");
  if (request.status !== "pending") throw new UserError("Request is not pending");

  const { speakerId, teamId } = request;
  // Deleting the speaker cascades the request row; audit keeps the decision.
  await db.delete(speakers).where(eq(speakers.id, speakerId));
  await writeAudit({
    actorId: ctx.userId,
    action: "speaker.delete.approve",
    entityType: "speaker",
    entityId: speakerId,
    details: { teamId, requestId },
  });
  revalidatePath(`/admin/teams/${teamId}`);
  revalidatePath("/admin/teams");
}));

export const rejectSpeakerDeletion = action(atomic(async (requestId: string) => {
  const ctx = await getAuthContext();
  if (!ctx) throw new UserError("UNAUTHORIZED");
  requirePermission(ctx, "teams:manage_all");

  const request = await db.query.speakerDeletionRequests.findFirst({
    where: (t, { eq: e }) => e(t.id, requestId),
  });
  if (!request) throw new UserError("NOT_FOUND");
  if (request.status !== "pending") throw new UserError("Request is not pending");

  await db
    .update(speakerDeletionRequests)
    .set({
      status: "rejected",
      decidedBy: ctx.userId,
      decidedAt: new Date(),
    })
    .where(eq(speakerDeletionRequests.id, requestId));
  await writeAudit({
    actorId: ctx.userId,
    action: "speaker.delete.reject",
    entityType: "speaker_deletion_request",
    entityId: requestId,
    details: { speakerId: request.speakerId, teamId: request.teamId },
  });
  revalidatePath(`/admin/teams/${request.teamId}`);
  revalidatePath("/admin/teams");
}));
