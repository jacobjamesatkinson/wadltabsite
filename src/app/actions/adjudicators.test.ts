import fs from "fs";
import os from "os";
import path from "path";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db, ensureDbReady } from "@/db";
import {
  adjudicatorAssignments,
  adjudicatorAvailability,
  adjudicatorPhotos,
  adjudicatorProfiles,
  competitions,
  competitionTimeslots,
  debates,
  defaultCompetitionConfig,
  rounds,
  user,
  userRoles,
  venues,
} from "@/db/schema";
import { loadPublicDrawData } from "@/lib/public-draw";
import { loadAuthContext } from "@/lib/permissions";
import { autoAllocateVenue, savePanels, setAdjudicatorPhoto } from "./adjudicators";
import { setAdjudicatorAvailability } from "./availability";

let actingAs = "admin";
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/auth/session", () => ({ getAuthContext: () => loadAuthContext(actingAs) }));

const chair = (adjudicatorId: string) => ({ adjudicatorId, role: "chair" as const });

describe("allocating adjudicators", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wadl-adjudicators-"));

  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", "pglite");
    vi.stubEnv("PGLITE_DATA_DIR", dir);
    await ensureDbReady();
    await migrate(db as Parameters<typeof migrate>[0], { migrationsFolder: "src/db/migrations" });

    await db.insert(user).values(
      ["admin", "head", "ann", "bob"].map((id) => ({ id, name: id, email: `${id}@example.com` }))
    );
    await db.insert(competitions).values({
      id: "c",
      name: "WADL",
      shortName: "WADL",
      season: "2026",
      config: defaultCompetitionConfig,
    });
    await db.insert(venues).values([
      { id: "hale", name: "Hale", rosterDay: "Monday A" },
      { id: "ccgs", name: "CCGS", rosterDay: "Monday A" },
      { id: "modern", name: "Perth Modern", rosterDay: "Tuesday A" },
    ]);
    await db.insert(userRoles).values([
      { id: "r1", userId: "admin", role: "admin" },
      { id: "r2", userId: "head", role: "head_adjudicator", venueId: "hale" },
      { id: "r3", userId: "ann", role: "adjudicator" },
      { id: "r4", userId: "bob", role: "adjudicator" },
    ]);
    await db.insert(adjudicatorProfiles).values([
      { id: "1", userId: "ann", rating: 90 },
      { id: "2", userId: "bob", rating: 40 },
    ]);
    await db.insert(competitionTimeslots).values({ id: "t", competitionId: "c", startsAt: "18:15" });
    await db.insert(rounds).values({
      id: "1",
      competitionId: "c",
      number: 1,
      name: "Round 1",
      date: new Date(2026, 9, 26, 12),
      drawStatus: "published",
    });
    await db.insert(debates).values(
      [
        { id: "h1", venueId: "hale" },
        { id: "h2", venueId: "hale" },
        { id: "c1", venueId: "ccgs" },
        { id: "m1", venueId: "modern" },
      ].map((d) => ({ ...d, roundId: "1", timeslotId: "t" }))
    );
  }, 60_000);

  afterAll(async () => {
    await (globalThis as { wadlPglite?: { close(): Promise<void> } }).wadlPglite?.close();
    vi.unstubAllEnvs();
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });

  beforeEach(async () => {
    actingAs = "admin";
    await db.delete(adjudicatorAssignments);
    await db.delete(adjudicatorAvailability);
  });

  const panels = async () =>
    (await db.select().from(adjudicatorAssignments))
      .map((a) => `${a.debateId}:${a.adjudicatorId}:${a.role}${a.overridden ? "!" : ""}`)
      .sort();
  const save = (changes: Parameters<typeof savePanels>[0]["changes"], override?: boolean) =>
    savePanels({ roundId: "1", changes, override });
  const place = (debateId: string, id: string, override?: boolean) =>
    save([{ debateId, before: [], after: [chair(id)] }], override);

  it("swaps two rooms in one save", async () => {
    await place("h1", "1");
    await place("h2", "2");
    const result = await save([
      { debateId: "h1", before: [chair("1")], after: [chair("2")] },
      { debateId: "h2", before: [chair("2")], after: [chair("1")] },
    ]);
    expect(result).toBeUndefined();
    expect(await panels()).toEqual(["h1:2:chair", "h2:1:chair"]);
  });

  it("refuses a change made from an out-of-date screen", async () => {
    await place("h1", "1");
    expect(await place("h1", "2")).toHaveProperty("error");
    expect(await panels()).toEqual(["h1:1:chair"]);
  });

  it("lets only admins place someone who is unavailable", async () => {
    await setAdjudicatorAvailability({
      adjudicatorId: "1",
      roundId: "1",
      venueId: "hale",
      timeslotIds: ["t"],
      available: false,
    });
    expect(await place("h1", "1")).toHaveProperty("error");
    actingAs = "head";
    expect(await place("h1", "1", true)).toHaveProperty("error");
    expect(await panels()).toEqual([]);
    actingAs = "admin";
    await place("h1", "1", true);
    expect(await panels()).toEqual(["h1:1:chair!"]);
  });

  it("never puts someone in two rooms at once, even as an override", async () => {
    await place("h1", "1");
    expect(await place("h2", "1", true)).toHaveProperty("error");
    expect(await place("c1", "1", true)).toHaveProperty("error");
    expect(await panels()).toEqual(["h1:1:chair"]);
  });

  it("allows a second venue on another day, and leaves the first alone", async () => {
    await place("h1", "1");
    await autoAllocateVenue({ roundId: "1", venueId: "modern" });
    expect(await panels()).toEqual(["h1:1:chair", "m1:1:chair"]);
  });

  it("keeps a head adjudicator to their own venue", async () => {
    actingAs = "head";
    expect(await place("c1", "1")).toHaveProperty("error");
    expect(await autoAllocateVenue({ roundId: "1", venueId: "ccgs" })).toHaveProperty("error");
    await place("h1", "1");
    expect(await panels()).toEqual(["h1:1:chair"]);
  });

  it("shows judges on the public draw, but not trainees", async () => {
    await save([
      { debateId: "h1", before: [], after: [chair("1"), { adjudicatorId: "2", role: "trainee" }] },
    ]);
    const { rows } = await loadPublicDrawData();
    const text = JSON.stringify(rows);
    expect([text.includes("ann"), text.includes("bob")]).toEqual([true, false]);
  });

  it("lets adjudicators change only their own photo and availability", async () => {
    actingAs = "ann";
    const photo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const free = { roundId: "1", venueId: "hale", timeslotIds: ["t"], available: true };
    expect(await setAdjudicatorPhoto("1", photo)).toBeUndefined();
    expect(await setAdjudicatorPhoto("2", photo)).toHaveProperty("error");
    expect(await setAdjudicatorAvailability({ adjudicatorId: "1", ...free })).toBeUndefined();
    expect(await setAdjudicatorAvailability({ adjudicatorId: "2", ...free })).toHaveProperty("error");
    expect(await place("h1", "1")).toHaveProperty("error");
    const saved = await db
      .select({ id: adjudicatorPhotos.adjudicatorId })
      .from(adjudicatorPhotos)
      .where(eq(adjudicatorPhotos.adjudicatorId, "1"));
    expect(saved).toHaveLength(1);
  });
});
