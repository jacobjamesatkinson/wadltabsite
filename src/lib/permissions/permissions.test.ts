import { describe, expect, it } from "vitest";
import {
  canAccessInstitution,
  canManageVenue,
  hasPermission,
  venueScope,
  permissionsForRoles,
  primaryRole,
} from "./index";
import type { AuthContext } from "./types";

function ctx(partial: Partial<AuthContext> & Pick<AuthContext, "roles">): AuthContext {
  return {
    userId: "u1",
    email: "t@example.com",
    name: "Test",
    status: "active",
    ...partial,
  };
}

describe("permissions", () => {
  it("grants admin full manage permissions", () => {
    const c = ctx({ roles: [{ role: "admin" }] });
    expect(hasPermission(c, "draws:manage")).toBe(true);
    expect(hasPermission(c, "accounts:manage")).toBe(true);
    expect(permissionsForRoles(c.roles).has("audit:view")).toBe(true);
  });

  it("scopes coordinators to own institutions", () => {
    const c = ctx({
      roles: [{ role: "coordinator", institutionId: "inst-a" }],
    });
    expect(hasPermission(c, "teams:manage_own")).toBe(true);
    expect(hasPermission(c, "draws:manage")).toBe(false);
    expect(canAccessInstitution(c, "inst-a")).toBe(true);
    expect(canAccessInstitution(c, "inst-b")).toBe(false);
  });

  it("denies disabled accounts even with roles", () => {
    const c = ctx({
      status: "disabled",
      roles: [{ role: "admin" }],
    });
    expect(hasPermission(c, "admin:manage")).toBe(false);
  });

  it("picks primary role for home routing", () => {
    const c = ctx({
      roles: [
        { role: "adjudicator" },
        { role: "coordinator", institutionId: "x" },
        { role: "admin" },
      ],
    });
    expect(primaryRole(c)).toBe("admin");
  });

  it("does not give head adjudicators system admin", () => {
    const c = ctx({
      roles: [{ role: "head_adjudicator", competitionId: "c1" }],
    });
    expect(hasPermission(c, "ha:venue_manage")).toBe(true);
    expect(hasPermission(c, "accounts:manage")).toBe(false);
    expect(hasPermission(c, "admin:manage")).toBe(false);
  });

  it("limits head adjudicators to their venues", () => {
    const scoped = ctx({
      roles: [
        { role: "head_adjudicator", venueId: "v1" },
        { role: "head_adjudicator", venueId: "v2" },
      ],
    });
    expect(venueScope(scoped)).toEqual(["v1", "v2"]);
    expect(canManageVenue(scoped, "v2")).toBe(true);
    expect(canManageVenue(scoped, "v3")).toBe(false);
    expect(canManageVenue(scoped, null)).toBe(false);
  });

  it("leaves admins and head adjudicators without a venue unrestricted", () => {
    expect(venueScope(ctx({ roles: [{ role: "head_adjudicator" }] }))).toBeNull();
    expect(
      canManageVenue(
        ctx({ roles: [{ role: "admin" }, { role: "head_adjudicator", venueId: "v1" }] }),
        "v9"
      )
    ).toBe(true);
  });

  it("gives other roles no venue access", () => {
    const c = ctx({ roles: [{ role: "adjudicator" }] });
    expect(venueScope(c)).toEqual([]);
    expect(canManageVenue(c, "v1")).toBe(false);
  });
});
