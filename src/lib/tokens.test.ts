import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateRawToken, openToken, sealToken } from "./tokens";

describe("team token sealing", () => {
  beforeEach(() => vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-one"));
  afterEach(() => vi.unstubAllEnvs());

  it("round-trips without storing the raw token", () => {
    const raw = generateRawToken();
    const sealed = sealToken(raw);
    expect(sealed).not.toContain(raw);
    expect(openToken(sealed)).toBe(raw);
  });

  it("returns null for tampered values or a changed secret", () => {
    const sealed = sealToken(generateRawToken());
    const flipped = sealed.slice(0, 10) + (sealed[10] === "A" ? "B" : "A") + sealed.slice(11);
    expect(openToken(flipped)).toBeNull();
    vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-two");
    expect(openToken(sealed)).toBeNull();
  });

  it("still reads links saved before encryption", () => {
    const raw = generateRawToken();
    expect(openToken(raw)).toBe(raw);
    expect(openToken(null)).toBeNull();
  });
});
