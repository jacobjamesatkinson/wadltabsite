import { describe, expect, it } from "vitest";
import { speakersClashOnBallot } from "./merge";

describe("speaker merge ballot check", () => {
  it("blocks a merge when both speakers spoke on one ballot without a duplicate", () => {
    expect(
      speakersClashOnBallot(
        [
          { ballotId: "b1", speakerId: "a", ghost: false },
          { ballotId: "b1", speakerId: "b", ghost: false },
        ],
        "a",
        "b"
      )
    ).toBe(true);
  });

  it("allows a merge when the shared ballot marks a duplicate speech", () => {
    expect(
      speakersClashOnBallot(
        [
          { ballotId: "b1", speakerId: "a", ghost: false },
          { ballotId: "b1", speakerId: "b", ghost: true },
        ],
        "a",
        "b"
      )
    ).toBe(false);
  });

  it("allows a merge when the speakers never shared a ballot", () => {
    expect(
      speakersClashOnBallot(
        [
          { ballotId: "b1", speakerId: "a", ghost: false },
          { ballotId: "b2", speakerId: "b", ghost: false },
        ],
        "a",
        "b"
      )
    ).toBe(false);
  });
});
