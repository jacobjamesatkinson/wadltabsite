import fs from "fs";
import os from "os";
import path from "path";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db, ensureDbReady } from "@/db";
import {
  byes,
  competitions,
  competitionTimeslots,
  defaultCompetitionConfig,
  debates,
  divisions,
  rounds,
  teams,
  user,
  userRoles,
  venues,
} from "@/db/schema";
import { loadDrawView } from "@/lib/draw/view";
import { loadPublicDrawData } from "@/lib/public-draw";
import { loadAuthContext } from "@/lib/permissions";
import { placeTeam, placeTeamOnBye } from "./draws";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/auth/session", () => ({ getAuthContext: () => loadAuthContext("admin") }));

describe("moving teams in and out of byes", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wadl-draws-"));

  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", "pglite");
    vi.stubEnv("PGLITE_DATA_DIR", dir);
    await ensureDbReady();
    await migrate(db as Parameters<typeof migrate>[0], { migrationsFolder: "src/db/migrations" });

    await db.insert(user).values({ id: "admin", name: "Admin", email: "admin@example.com" });
    await db.insert(userRoles).values({ id: "r", userId: "admin", role: "admin" });
    await db.insert(competitions).values({
      id: "c",
      name: "WADL",
      shortName: "WADL",
      season: "2026",
      config: defaultCompetitionConfig,
    });
    await db.insert(divisions).values({ id: "d", competitionId: "c", name: "Junior" });
    await db.insert(venues).values([
      { id: "v", name: "Hale" },
      { id: "v2", name: "CCGS" },
    ]);
    await db.insert(competitionTimeslots).values({ id: "t", competitionId: "c", startsAt: "18:15" });
    await db.insert(rounds).values({
      id: "1",
      competitionId: "c",
      number: 1,
      name: "Round 1",
      drawStatus: "published",
    });
    await db.insert(teams).values(
      ["A", "B", "C", "Spare", "Away"].map((name) => ({
        id: name,
        competitionId: "c",
        divisionId: "d",
        timeslotId: "t",
        venueId: name === "Away" ? "v2" : "v",
        name,
        identifier: name,
      }))
    );
  }, 60_000);

  afterAll(async () => {
    await (globalThis as { wadlPglite?: { close(): Promise<void> } }).wadlPglite?.close();
    vi.unstubAllEnvs();
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });

  // A v B, with the bye on C.
  beforeEach(async () => {
    await db.delete(debates);
    await db.delete(byes);
    await db.insert(debates).values({
      id: "1",
      roundId: "1",
      venueId: "v",
      timeslotId: "t",
      divisionId: "d",
      affirmativeTeamId: "A",
      affirmativeTeamName: "A",
      negativeTeamId: "B",
      negativeTeamName: "B",
    });
    await db.insert(byes).values({ id: "bye", roundId: "1", teamId: "C", reason: "Odd number" });
  });

  const state = async () => {
    const [d] = await db.select().from(debates);
    const onBye = await db.select().from(byes);
    return `${d!.affirmativeTeamName} v ${d!.negativeTeamName}, bye ${onBye.map((b) => b.teamId).join()}`;
  };
  const byeCount = async (id: string) =>
    (await db.select().from(teams).where(eq(teams.id, id)))[0]!.byes;

  it("passes the bye to the team displaced by the one leaving it", async () => {
    const result = await placeTeam({ debateId: "1", side: "negative", teamId: "C" });
    expect(result).toEqual({ displacedTeamId: null, byeTeamId: "B" });
    expect(await state()).toBe("A v C, bye B");
    expect([await byeCount("B"), await byeCount("C")]).toEqual([1, 0]);
  });

  it("swaps a debating team onto the bye", async () => {
    await placeTeamOnBye({ byeId: "bye", teamId: "A" });
    expect(await state()).toBe("C v B, bye A");
    expect([await byeCount("A"), await byeCount("C")]).toEqual([1, 0]);
  });

  it("sends the bye team to the tray when an unallocated team takes the bye", async () => {
    const result = await placeTeamOnBye({ byeId: "bye", teamId: "Spare" });
    expect(result).toEqual({ displacedTeamId: "C", byeTeamId: "Spare" });
    expect(await state()).toBe("A v B, bye Spare");
    expect((await loadDrawView("1")).unallocated.map((t) => t.name)).toContain("C");
  });

  it("removes the bye when its team fills an empty slot", async () => {
    await db.update(debates).set({ negativeTeamId: null, negativeTeamName: null });
    await placeTeam({ debateId: "1", side: "negative", teamId: "C" });
    expect(await state()).toBe("A v C, bye ");
  });

  it("refuses a team from another venue", async () => {
    expect(await placeTeamOnBye({ byeId: "bye", teamId: "Away" })).toEqual({
      error: "Away is in a different venue to this bye",
    });
    expect(await state()).toBe("A v B, bye C");
  });

  it("lists the bye beside the debates, on the affirmative with no room", async () => {
    const [group] = (await loadDrawView("1")).groups;
    expect([group!.debates.length, group!.byes.map((b) => b.team.name)]).toEqual([1, ["C"]]);
    const row = (await loadPublicDrawData()).rows.find((r) => r.bye);
    expect(row).toMatchObject({ venue: "Hale", affirmative: "C", negative: "Bye", room: "" });
  });
});
