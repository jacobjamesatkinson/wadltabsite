import { describe, expect, it } from "vitest";
import { matchLogoFile } from "./logo-match";

const schools = [
  { id: "1", name: "Perth Modern School", shortName: "PMOD" },
  { id: "2", name: "Perth College", shortName: "PC" },
  { id: "3", name: "Christ Church Grammar School", shortName: "CCGS" },
  { id: "4", name: "St Mary's Anglican Girls' School", shortName: "SMAGS" },
];

describe("matchLogoFile", () => {
  it("matches short names, ignoring case and words like logo", () => {
    expect(matchLogoFile("pmod.png", schools)).toBe("1");
    expect(matchLogoFile("CCGS_logo-final.svg", schools)).toBe("3");
    expect(matchLogoFile("PC (1).jpg", schools)).toBe("2");
  });

  it("matches full and shortened names", () => {
    expect(matchLogoFile("St Marys Anglican Girls School.png", schools)).toBe("4");
    expect(matchLogoFile("PerthModern.webp", schools)).toBe("1");
  });

  it("leaves unclear names for the admin", () => {
    expect(matchLogoFile("perth.png", schools)).toBeNull();
    expect(matchLogoFile("logo.png", schools)).toBeNull();
    expect(matchLogoFile("IMG_2041.png", schools)).toBeNull();
  });
});
