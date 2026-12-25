import type {
  AllocationAdjudicator,
  AllocationAssignment,
  AllocationCell,
  AllocationData,
} from "@/lib/adjudicators/load";

export type Issue =
  | { kind: "no-slot" }
  | { kind: "unavailable" }
  | { kind: "conflict" }
  | { kind: "own-school"; institution: string }
  | { kind: "double"; rooms: string[] };

/** Anything the server will refuse. Own school and double-booking are allowed. */
export function isBlocking(issue: Issue): boolean {
  return issue.kind === "no-slot" || issue.kind === "unavailable" || issue.kind === "conflict";
}

export type Assessment = {
  issues: Issue[];
  /** Already judging another room in this timeslot; picking them moves them. */
  movesFrom: { debateId: string; roomLabel: string; venueId: string | null } | null;
};

/** adjudicatorId|timeslotId -> every cell they are seated in. */
export type Bookings = Map<string, AllocationCell[]>;

export function bookingKey(adjudicatorId: string, timeslotId: string) {
  return `${adjudicatorId}|${timeslotId}`;
}

export function buildBookings(data: AllocationData): Bookings {
  const bookings: Bookings = new Map();
  for (const venue of data.venues) {
    for (const cell of venue.cells) {
      if (!cell.timeslotId) continue;
      for (const a of cell.assignments) {
        const key = bookingKey(a.adjudicatorId, cell.timeslotId);
        const list = bookings.get(key) ?? [];
        list.push(cell);
        bookings.set(key, list);
      }
    }
  }
  return bookings;
}

/** "Chloe Barnes" -> "C. Barnes". */
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name;
  return `${parts[0]![0]}. ${parts.slice(1).join(" ")}`;
}

/** Problems with putting this adjudicator in this room, ignoring any seat they already hold there. */
export function assess(adj: AllocationAdjudicator, cell: AllocationCell): Assessment {
  const issues: Issue[] = [];
  let movesFrom: Assessment["movesFrom"] = null;

  if (!cell.timeslotId) {
    issues.push({ kind: "no-slot" });
  } else {
    if (adj.unavailableTimeslotIds.includes(cell.timeslotId)) issues.push({ kind: "unavailable" });
    const placed = adj.placements[cell.timeslotId];
    if (placed && placed.debateId !== cell.debateId) {
      movesFrom = { debateId: placed.debateId, roomLabel: placed.roomLabel, venueId: placed.venueId };
    }
  }

  if (
    (cell.affirmativeTeamId && adj.conflictTeamIds.includes(cell.affirmativeTeamId)) ||
    (cell.negativeTeamId && adj.conflictTeamIds.includes(cell.negativeTeamId)) ||
    cell.institutionIds.some((id) => adj.conflictInstitutionIds.includes(id))
  ) {
    issues.push({ kind: "conflict" });
  }

  const ownIndex = adj.ownInstitutionIds.findIndex((id) => cell.institutionIds.includes(id));
  if (ownIndex >= 0) {
    issues.push({
      kind: "own-school",
      institution: adj.ownInstitutionNames[ownIndex] ?? "a competing school",
    });
  }

  return { issues, movesFrom };
}

/** Sentence for the adjudicator list, e.g. "Not available at 5:15 pm". */
export function describeForCandidate(issue: Issue, time: string): string {
  switch (issue.kind) {
    case "no-slot":
      return "This debate has no timeslot";
    case "unavailable":
      return `Not available at ${time}`;
    case "conflict":
      return "Has a conflict with a team or school here";
    case "own-school":
      return `From ${issue.institution}, one of the teams`;
    case "double":
      return `Also in ${issue.rooms.join(", ")} at ${time}`;
  }
}

/** Sentence for a room, e.g. "C. Barnes is also in 210.103 at 6:30 pm". */
export function describeForCell(issue: Issue, name: string, time: string): string {
  const who = shortName(name);
  switch (issue.kind) {
    case "no-slot":
      return "This debate has no timeslot";
    case "unavailable":
      return `${who} isn't available at ${time}`;
    case "conflict":
      return `${who} has a conflict with a team here`;
    case "own-school":
      return `${who} is from ${issue.institution}`;
    case "double":
      return `${who} is also in ${issue.rooms.join(", ")} at ${time}`;
  }
}

/** What is wrong with one adjudicator already seated in a room. */
export function seatIssues(
  cell: AllocationCell,
  seat: AllocationAssignment,
  adjMap: Map<string, AllocationAdjudicator>,
  bookings: Bookings
): Issue[] {
  const adj = adjMap.get(seat.adjudicatorId);
  if (!adj) return [];
  const all: Issue[] = assess(adj, cell).issues.filter((i) => i.kind !== "no-slot");
  if (cell.timeslotId) {
    const others = (bookings.get(bookingKey(adj.id, cell.timeslotId)) ?? []).filter(
      (c) => c.debateId !== cell.debateId
    );
    if (others.length > 0) all.push({ kind: "double", rooms: others.map((c) => c.roomLabel) });
  }
  return all;
}

/** Everything wrong with a room as it stands. */
export function cellProblems(
  cell: AllocationCell,
  adjMap: Map<string, AllocationAdjudicator>,
  bookings: Bookings,
  time: string
): string[] {
  const problems: string[] = [];
  if (!cell.affirmative || !cell.negative) problems.push("The draw is missing a team");
  for (const seat of cell.assignments) {
    for (const issue of seatIssues(cell, seat, adjMap, bookings)) {
      problems.push(describeForCell(issue, seat.adjudicatorName, time));
    }
  }
  return problems;
}
