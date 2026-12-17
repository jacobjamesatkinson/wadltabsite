import { notFound, redirect } from "next/navigation";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { action, unwrap, UserError } from "./action";

const failWith = (err: unknown) =>
  action(async () => {
    throw err;
  })();

describe("action", () => {
  afterEach(() => vi.restoreAllMocks());

  it("passes results through", async () => {
    expect(unwrap(await action(async (n: number) => ({ n }))(2))).toEqual({ n: 2 });
    expect(unwrap(await action(async () => {})())).toBeUndefined();
  });

  it("returns expected failures as readable messages", async () => {
    expect(await failWith(new UserError("Room not found"))).toEqual({ error: "Room not found" });
    expect(await failWith(new UserError("FORBIDDEN"))).toEqual({
      error: "You do not have permission to do that",
    });
    const invalid = z.string().min(1, "Enter a name").safeParse("").error;
    expect(await failWith(invalid)).toEqual({ error: "Enter a name" });
  });

  it("logs unexpected errors and keeps them generic", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const err = new Error("Failed query: select secret");
    expect(await failWith(err)).toEqual({ error: "Something went wrong. Please try again." });
    expect(log).toHaveBeenCalledWith(err);
  });

  it("lets redirect and notFound through", async () => {
    await expect(action(async () => redirect("/login"))()).rejects.toThrow("NEXT_REDIRECT");
    await expect(action(async () => notFound())()).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK");
  });

  it("unwrap throws the returned message for the caller's catch block", async () => {
    const result = await failWith(new UserError("Room not found"));
    expect(() => unwrap(result)).toThrow("Room not found");
  });
});
