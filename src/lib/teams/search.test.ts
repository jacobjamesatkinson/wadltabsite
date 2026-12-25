import { describe, expect, it } from "vitest";
import { matchesTeamSearch, teamSearchText } from "./display-name";

const modern = { name: "Perth Modern", shortName: "PMOD" };

describe("team search text", () => {
  const text = teamSearchText("PMOD 5", { name: "5" }, modern).toLowerCase();

  it("matches the short name and the full institution name", () => {
    expect(text.includes("pmod 5")).toBe(true);
    expect(text.includes("perth modern 5")).toBe(true);
  });

  it("still includes the shown name when the team has no institution", () => {
    expect(teamSearchText("Spare", { name: "Spare" }, null)).toBe("Spare Spare");
  });

  it("finds a team when the query uses part of the full name", () => {
    const hay = teamSearchText("PMOD 5", { name: "5" }, { name: "Perth Modern School", shortName: "PMOD" });
    expect(matchesTeamSearch(hay, "Perth Modern 5")).toBe(true);
    expect(matchesTeamSearch(hay, "PMOD 5")).toBe(true);
    expect(matchesTeamSearch(hay, "Perth Modern 15")).toBe(false);
  });
});
