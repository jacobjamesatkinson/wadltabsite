import { describe, expect, it } from "vitest";
import { allocateVenue } from "./allocate";
import type { AllocationAdjudicator, AllocationCell, AllocationData } from "./load";
import {
  applyChanges,
  availabilityKey,
  checkChanges,
  clearPanels,
  findIssues,
  moveSeat,
  placeAdjudicator,
  roomNotes,
  swapPanels,
  swapSeats,
  undoChanges,
  type PanelSeat,
} from "./rules";

const DAYS: Record<string, string> = { hale: "2026-10-28", ccgs: "2026-10-26", trinity: "2026-10-28" };

type CellInput = { id: string; slot: string; venue?: string; room?: string; strength?: number; seats?: PanelSeat[] };

function person(id: string, over: Partial<AllocationAdjudicator> = {}): AllocationAdjudicator {
  return {
    id,
    name: id,
    rating: null,
    photoUrl: null,
    conflictInstitutionIds: [],
    conflictTeamIds: [],
    unavailable: [],
    answeredVenueIds: [],
    placements: [],
    otherRoundDebates: 0,
    ...over,
  };
}

function build(people: AllocationAdjudicator[], cells: CellInput[], panelSize = 1): AllocationData {
  const full = cells.map(({ id, slot, venue = "hale", room = id, strength, seats = [] }): AllocationCell => ({
    debateId: id,
    venueId: venue,
    venueName: venue,
    dayKey: DAYS[venue]!,
    roomId: room,
    roomLabel: room,
    timeslotId: slot,
    affirmative: `${id} aff`,
    negative: `${id} neg`,
    affirmativeTeamId: `${id}-aff`,
    negativeTeamId: `${id}-neg`,
    affirmativeLogo: null,
    negativeLogo: null,
    institutionIds: [],
    strength: strength ?? null,
    bracket: 0,
    division: null,
    divisionChipColor: null,
    seats: [],
  }));
  const empty: AllocationData = {
    round: { id: "1" } as AllocationData["round"],
    panelSize,
    timeslots: ["17:15", "18:15", "19:15"].map((startsAt, i) => ({
      id: `t${i + 1}`,
      startsAt,
      sortOrder: i,
    })),
    venues: [...new Set(full.map((c) => c.venueId))].map((id) => ({
      id,
      name: id,
      day: null,
      dayKey: DAYS[id]!,
      rooms: [],
      cells: full.filter((c) => c.venueId === id),
    })),
    adjudicators: people,
  };
  return applyChanges(
    empty,
    cells.flatMap((c) => (c.seats ? [{ debateId: c.id, before: [], after: c.seats }] : []))
  );
}

const chair = (adjudicatorId: string): PanelSeat => ({ adjudicatorId, role: "chair" });

/** "a:chair b:trainee" for each debate. */
function panels(data: AllocationData): Record<string, string> {
  return Object.fromEntries(
    data.venues
      .flatMap((v) => v.cells)
      .map((c) => [c.debateId, c.seats.map((s) => `${s.adjudicatorId}:${s.role}`).join(" ")])
  );
}

const fill = (data: AllocationData, venue = "hale") => {
  const { changes, unfilled } = allocateVenue(data, venue);
  expect(checkChanges(data, changes)).toEqual({ error: null, warnings: [] });
  return { panels: panels(applyChanges(data, changes)), unfilled };
};

describe("allocateVenue", () => {
  it("gives the strongest room the highest rated adjudicator", () => {
    const data = build(
      [person("low", { rating: 40 }), person("unrated"), person("high", { rating: 90 })],
      [
        { id: "weak", slot: "t1", strength: 200 },
        { id: "strong", slot: "t1", strength: 230 },
        { id: "middle", slot: "t1", strength: 215 },
      ]
    );
    expect(fill(data).panels).toEqual({
      strong: "high:chair",
      middle: "low:chair",
      weak: "unrated:chair",
    });
  });

  it("keeps the same people on for all three timeslots", () => {
    const people = ["a", "b", "c", "d"].map((id) => person(id));
    const data = build(
      people,
      ["t1", "t2", "t3"].flatMap((slot) => [
        { id: `${slot}-1`, slot, room: "1" },
        { id: `${slot}-2`, slot, room: "2" },
      ])
    );
    const result = fill(data).panels;
    for (const room of ["1", "2"]) {
      expect(new Set(["t1", "t2", "t3"].map((s) => result[`${s}-${room}`])).size).toBe(1);
    }
  });

  it("prefers someone free all night to an equal who is not", () => {
    const data = build(
      [person("a", { unavailable: [availabilityKey("hale", "t2")] }), person("b")],
      [
        { id: "d1", slot: "t1" },
        { id: "d2", slot: "t2" },
      ]
    );
    expect(fill(data).panels).toEqual({ d1: "b:chair", d2: "b:chair" });
  });

  it("keeps on someone an admin already placed, and leaves their seat alone", () => {
    const data = build(
      [person("best", { rating: 99 }), person("placed", { rating: 10 })],
      [
        { id: "d1", slot: "t1", seats: [chair("placed")] },
        { id: "d2", slot: "t2" },
      ]
    );
    expect(fill(data).panels).toEqual({ d1: "placed:chair", d2: "placed:chair" });
  });

  it("uses someone who is at another venue on a different day, but not the same day", () => {
    const people = [person("a")];
    const elsewhere = (venue: string) =>
      build(people, [
        { id: "other", slot: "t1", venue, seats: [chair("a")] },
        { id: "here", slot: "t1" },
      ]);
    expect(fill(elsewhere("ccgs"))).toEqual({
      panels: { other: "a:chair", here: "a:chair" },
      unfilled: 0,
    });
    expect(fill(elsewhere("trinity"))).toEqual({
      panels: { other: "a:chair", here: "" },
      unfilled: 1,
    });
  });

  it("gives every room a chair before adding panellists, and ignores trainees", () => {
    const data = build(
      [person("a", { rating: 90 }), person("b", { rating: 80 }), person("c", { rating: 70 }), person("t")],
      [
        { id: "d1", slot: "t1", strength: 230, seats: [{ adjudicatorId: "t", role: "trainee" }] },
        { id: "d2", slot: "t1", strength: 200 },
      ],
      2
    );
    expect(fill(data)).toEqual({
      panels: { d1: "a:chair c:panellist t:trainee", d2: "b:chair" },
      unfilled: 1,
    });
  });

  it("skips conflicts", () => {
    const data = build([person("a", { conflictTeamIds: ["d1-aff"] })], [{ id: "d1", slot: "t1" }]);
    expect(fill(data)).toEqual({ panels: { d1: "" }, unfilled: 1 });
  });
});

describe("changing panels", () => {
  const data = build(
    [person("a"), person("b"), person("c")],
    [
      { id: "d1", slot: "t1", seats: [chair("a"), { adjudicatorId: "c", role: "trainee" }] },
      { id: "d2", slot: "t1", seats: [chair("b")] },
      { id: "d3", slot: "t2" },
      { id: "away", slot: "t3", venue: "trinity" },
    ]
  );
  const after = (changes: ReturnType<typeof swapSeats>, from = data) => panels(applyChanges(from, changes));

  it("swaps two people between rooms, and undoes it", () => {
    const changes = swapSeats(
      data,
      { debateId: "d1", adjudicatorId: "a" },
      { debateId: "d2", adjudicatorId: "b" }
    );
    expect(after(changes)).toMatchObject({ d1: "b:chair c:trainee", d2: "a:chair" });
    const swapped = applyChanges(data, changes);
    expect(after(undoChanges(changes), swapped)).toEqual(panels(data));
  });

  it("swaps when the person picked is already judging at that time", () => {
    const changes = placeAdjudicator(data, "b", [{ debateId: "d1", role: "chair" }]);
    expect(after(changes)).toMatchObject({ d1: "b:chair c:trainee", d2: "a:chair" });
    expect(checkChanges(data, changes).error).toBeNull();
  });

  it("puts one person in several timeslots at once", () => {
    const changes = placeAdjudicator(data, "c", [
      { debateId: "d2", role: "chair" },
      { debateId: "d3", role: "chair" },
    ]);
    expect(after(changes)).toMatchObject({
      d1: "a:chair b:trainee",
      d2: "c:chair",
      d3: "c:chair",
    });
  });

  it("trades roles inside one room", () => {
    const changes = placeAdjudicator(data, "c", [{ debateId: "d1", role: "chair" }]);
    expect(after(changes).d1).toBe("c:chair a:trainee");
  });

  it("moves someone to an empty room, and swaps chairs with a full one", () => {
    expect(after(moveSeat(data, { debateId: "d1", adjudicatorId: "a" }, "d3"))).toMatchObject({
      d1: "c:trainee",
      d3: "a:chair",
    });
    expect(after(moveSeat(data, { debateId: "d1", adjudicatorId: "a" }, "d2"))).toMatchObject({
      d1: "b:chair c:trainee",
      d2: "a:chair",
    });
  });

  it("swaps and clears whole rooms", () => {
    expect(after(swapPanels(data, [["d1", "d2"]]))).toMatchObject({
      d1: "b:chair",
      d2: "a:chair c:trainee",
    });
    expect(after(clearPanels(data, ["d1", "d2", "d3"]))).toMatchObject({ d1: "", d2: "" });
  });

  it("warns about another venue on the same day, and refuses two rooms at once", () => {
    const away = placeAdjudicator(data, "a", [{ debateId: "away", role: "chair" }]);
    expect(checkChanges(data, away).warnings.map((w) => w.text)).toEqual([
      "a is at hale on the same day",
    ]);
    const twice = [
      { debateId: "d2", before: [chair("b")], after: [chair("b"), { adjudicatorId: "a", role: "trainee" as const }] },
    ];
    expect(checkChanges(data, twice).error).toMatch(/^a is in room d1 at 5:15/);
  });

  it("refuses a change based on an out-of-date panel", () => {
    const stale = [{ debateId: "d2", before: [], after: [chair("c")] }];
    expect(checkChanges(data, stale).error).toMatch(/Someone else/);
  });

  it("stops flagging a problem once an admin has accepted it", () => {
    const people = [person("a", { unavailable: [availabilityKey("hale", "t2")] })];
    const before = build(people, [{ id: "d", slot: "t2" }]);
    const changes = placeAdjudicator(before, "a", [{ debateId: "d", role: "chair" }]);
    expect(findIssues(people[0]!, before.venues[0]!.cells[0]!)).toEqual([{ kind: "unavailable" }]);
    const notes = (accepted: boolean) => {
      const next = applyChanges(before, changes, () => accepted);
      return roomNotes(
        next,
        next.venues[0]!.cells[0]!,
        new Map(next.adjudicators.map((x) => [x.id, x]))
      );
    };
    expect(notes(false).problems).toHaveLength(1);
    expect(notes(true)).toMatchObject({ problems: [], accepted: [expect.stringMatching(/available/)] });
  });
});
