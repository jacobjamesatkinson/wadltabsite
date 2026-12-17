import fs from "fs";
import os from "os";
import path from "path";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { action, UserError } from "@/lib/action";
import { writeAudit } from "@/lib/audit";
import { atomic, db, ensureDbReady } from "./index";
import { institutions } from "./schema";

describe("atomic", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wadl-atomic-"));

  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", "pglite");
    vi.stubEnv("PGLITE_DATA_DIR", dir);
    await ensureDbReady();
    await migrate(db as Parameters<typeof migrate>[0], {
      migrationsFolder: "src/db/migrations",
    });
  }, 60_000);
  afterAll(() => {
    vi.unstubAllEnvs();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const addInstitution = atomic(async (id: string) => {
    await db.insert(institutions).values({ id, name: id, shortName: id });
    await writeAudit({ action: "test", entityType: "institution", entityId: id });
  });
  const ids = async () => (await db.select().from(institutions)).map((i) => i.id);
  const audited = async () => (await db.query.auditEvents.findMany()).map((a) => a.entityId);

  it("commits nested actions together and returns the result", async () => {
    const result = await atomic(async () => {
      await addInstitution("a");
      await addInstitution("b");
      return "done";
    })();
    expect(result).toBe("done");
    expect(await ids()).toEqual(["a", "b"]);
  });

  it("rolls back nested actions and shared helpers when a later step fails", async () => {
    await expect(
      atomic(async () => {
        await addInstitution("c");
        throw new Error("boom");
      })()
    ).rejects.toThrow("boom");
    expect(await ids()).toEqual(["a", "b"]);
    expect(await audited()).not.toContain("c");
  });
  it("rolls back and returns the message when an action fails after a write", async () => {
    const save = action(
      atomic(async () => {
        await addInstitution("d");
        throw new UserError("Choose an institution");
      })
    );
    expect(await save()).toEqual({ error: "Choose an institution" });
    expect(await ids()).toEqual(["a", "b"]);
    expect(await audited()).not.toContain("d");
  });
});
