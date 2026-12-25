import { describe, expect, it } from "vitest";
import { summariseScores } from "./record";

const debate = (id: string, affirmativeTeamId: string, negativeTeamId: string) => ({
  id,
  affirmativeTeamId,
  negativeTeamId,
});
const ballot = (
  debateId: string,
  affirmativePoints: number,
  negativePoints: number,
  extra: { status?: "accepted" | "submitted"; discarded?: boolean } = {}
) => ({
  debateId,
  affirmativePoints,
  negativePoints,
  status: extra.status ?? ("accepted" as const),
  discarded: extra.discarded ?? false,
});

describe("summariseScores", () => {
  it("averages this team's side and adds up its opponents' points", () => {
    const debates = [debate("1", "a", "b"), debate("2", "c", "a"), debate("3", "b", "c")];
    const ballots = [ballot("1", 220, 230), ballot("2", 225, 230), ballot("3", 210, 215)];
    // a scored 220 and 230. b scored 230 and 210; c scored 225 and 215.
    expect(summariseScores("a", debates, ballots)).toEqual({
      average: 225,
      deviation: 5,
      drawStrength: 880,
    });
  });

  it("ignores ballots that are unconfirmed or discarded", () => {
    const debates = [debate("1", "a", "b"), debate("2", "a", "c")];
    const ballots = [
      ballot("1", 220, 230, { status: "submitted" }),
      ballot("2", 225, 230, { discarded: true }),
    ];
    expect(summariseScores("a", debates, ballots)).toEqual({
      average: null,
      deviation: null,
      drawStrength: null,
    });
  });

  it("needs two results before giving a deviation", () => {
    const result = summariseScores("a", [debate("1", "a", "b")], [ballot("1", 220, 230)]);
    expect(result).toEqual({ average: 220, deviation: null, drawStrength: 230 });
  });
});
