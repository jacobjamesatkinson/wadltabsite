import { formatTimeslotTime } from "@/lib/timeslots/format";
import type {
  AllocationAdjudicator,
  AllocationCell,
  AllocationData,
  AllocationVenue,
  Placement,
} from "./load";
import { isJudge, sortPanel, type AdjRole } from "./roles";

/**
 * Who may judge what. The auto-allocator, the save action and the allocation screen all
 * use these, so they cannot disagree. No database access: this also runs in the browser.
 */

export type Issue =
  | { kind: "no-slot" }
  /** In another room at the same time on the same day. */
  | { kind: "clash"; at: Placement }
  /** At another venue on the same day. */
  | { kind: "same-day"; at: Placement }
  | { kind: "unavailable" }
  | { kind: "conflict" };

export type PanelSeat = { adjudicatorId: string; role: AdjRole };

/** One debate's whole panel, before and after. Swapping the two undoes it. */
export type PanelChange = { debateId: string; before: PanelSeat[]; after: PanelSeat[] };

export const availabilityKey = (venueId: string, timeslotId: string) => `${venueId}|${timeslotId}`;

/** Nobody can be in two rooms at once, so an admin cannot override these. */
export function isFixed(issue: Issue): boolean {
  return issue.kind === "no-slot" || issue.kind === "clash";
}

/** Problems with this adjudicator judging this debate, ignoring any seat they hold in it. */
export function findIssues(adj: AllocationAdjudicator, cell: AllocationCell): Issue[] {
  if (!cell.timeslotId) return [{ kind: "no-slot" }];
  const issues: Issue[] = [];

  const sameDay = adj.placements.filter(
    (p) => p.debateId !== cell.debateId && p.dayKey === cell.dayKey
  );
  const clash = sameDay.find((p) => p.timeslotId === cell.timeslotId);
  const elsewhere = sameDay.find((p) => p.venueId !== cell.venueId);
  if (clash) issues.push({ kind: "clash", at: clash });
  else if (elsewhere) issues.push({ kind: "same-day", at: elsewhere });

  if (adj.unavailable.includes(availabilityKey(cell.venueId, cell.timeslotId))) {
    issues.push({ kind: "unavailable" });
  }
  if (
    [cell.affirmativeTeamId, cell.negativeTeamId].some(
      (id) => id !== null && adj.conflictTeamIds.includes(id)
    ) ||
    cell.institutionIds.some((id) => adj.conflictInstitutionIds.includes(id))
  ) {
    issues.push({ kind: "conflict" });
  }
  return issues;
}

/** Follows a name: "isn't available at 5:15 pm". */
export function describeIssue(issue: Issue, cell: AllocationCell, time: string): string {
  switch (issue.kind) {
    case "no-slot":
      return "can't be placed, because this debate has no timeslot";
    case "clash":
      return issue.at.venueId === cell.venueId
        ? `is in room ${issue.at.roomLabel} at ${time}`
        : `is at ${issue.at.venueName}, room ${issue.at.roomLabel}, at ${time}`;
    case "same-day":
      return `is at ${issue.at.venueName} on the same day`;
    case "unavailable":
      return `isn't available at ${time}`;
    case "conflict":
      return "has a conflict with a team or school here";
  }
}

export function timeOf(data: Pick<AllocationData, "timeslots">, timeslotId: string | null): string {
  const slot = data.timeslots.find((t) => t.id === timeslotId);
  return slot ? formatTimeslotTime(slot.startsAt) : "no timeslot";
}

export function judgeCount(cell: AllocationCell): number {
  return cell.seats.filter((s) => isJudge(s.role)).length;
}

export function hasChair(cell: AllocationCell): boolean {
  return cell.seats.some((s) => s.role === "chair");
}

export function isAllocated(cell: AllocationCell, panelSize: number): boolean {
  return hasChair(cell) && judgeCount(cell) >= panelSize;
}

export type RoomNotes = {
  /** Things to fix. */
  problems: string[];
  /** Problems an admin has already accepted. */
  accepted: string[];
};

export function roomNotes(
  data: AllocationData,
  cell: AllocationCell,
  adjudicators: Map<string, AllocationAdjudicator>
): RoomNotes {
  const notes: RoomNotes = { problems: [], accepted: [] };
  if (!cell.affirmative || !cell.negative) notes.problems.push("The draw is missing a team");
  if (cell.seats.length > 0 && !hasChair(cell)) notes.problems.push("There is no chair");
  const time = timeOf(data, cell.timeslotId);
  for (const seat of cell.seats) {
    const adj = adjudicators.get(seat.adjudicatorId);
    if (!adj) {
      notes.problems.push(`${seat.name} is no longer an active adjudicator`);
      continue;
    }
    for (const issue of findIssues(adj, cell)) {
      const list = seat.overridden && !isFixed(issue) ? notes.accepted : notes.problems;
      list.push(`${seat.name} ${describeIssue(issue, cell, time)}`);
    }
  }
  return notes;
}

/* ---------- Ranking ---------- */

export type Fit = {
  adj: AllocationAdjudicator;
  /** Other debates they are judging at this venue on the same day. */
  here: Placement[];
  /** This venue's timeslots they can do. */
  openSlots: string[];
};

export function venueSlotIds(venue: AllocationVenue): Set<string> {
  return new Set(venue.cells.flatMap((c) => (c.timeslotId ? [c.timeslotId] : [])));
}

export function fitFor(
  adj: AllocationAdjudicator,
  venue: AllocationVenue,
  ignoreDebateIds: ReadonlySet<string> = new Set()
): Fit {
  return {
    adj,
    here: adj.placements.filter(
      (p) => p.venueId === venue.id && !ignoreDebateIds.has(p.debateId)
    ),
    openSlots: [...venueSlotIds(venue)].filter(
      (id) => !adj.unavailable.includes(availabilityKey(venue.id, id))
    ),
  };
}

/** Best first: at the venue already, then highest rated, then free for longest, then used least. */
export function compareFit(a: Fit, b: Fit): number {
  return (
    Number(b.here.length > 0) - Number(a.here.length > 0) ||
    (b.adj.rating ?? -1) - (a.adj.rating ?? -1) ||
    b.openSlots.length - a.openSlots.length ||
    a.adj.placements.length +
      a.adj.otherRoundDebates -
      (b.adj.placements.length + b.adj.otherRoundDebates) ||
    a.adj.name.localeCompare(b.adj.name)
  );
}

const roomKey = (cell: AllocationCell) => cell.roomId ?? `label:${cell.roomLabel}`;

/**
 * Rank each room in a venue by the total of its debate scores.
 * The highest total is 1. Rooms with no scores are left out. Equal totals share a rank.
 */
export function roomRanks(cells: AllocationCell[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const cell of cells) {
    if (cell.strength == null) continue;
    const key = roomKey(cell);
    totals.set(key, (totals.get(key) ?? 0) + cell.strength);
  }
  const ordered = [...totals.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], undefined, { numeric: true })
  );
  const ranks = new Map<string, number>();
  let rank = 0;
  let seen = 0;
  let previous: number | null = null;
  for (const [key, total] of ordered) {
    seen += 1;
    if (previous == null || total !== previous) rank = seen;
    ranks.set(key, rank);
    previous = total;
  }
  return ranks;
}

export function roomRankOf(cell: AllocationCell, ranks: Map<string, number>) {
  return ranks.get(roomKey(cell)) ?? null;
}

/** Strongest room first; rooms without scores follow, by win bracket and then room name. */
export function compareStrength(a: AllocationCell, b: AllocationCell): number {
  return (
    (b.strength ?? -1) - (a.strength ?? -1) ||
    b.bracket - a.bracket ||
    a.roomLabel.localeCompare(b.roomLabel, undefined, { numeric: true, sensitivity: "base" })
  );
}

/* ---------- Changing panels ---------- */

const toSeats = (cell: AllocationCell): PanelSeat[] =>
  cell.seats.map(({ adjudicatorId, role }) => ({ adjudicatorId, role }));

const panelKey = (seats: PanelSeat[]) =>
  seats
    .map((s) => `${s.adjudicatorId}:${s.role}`)
    .sort()
    .join();

/** The data as it would be with these panels. `overridden` marks seats added by this change. */
export function applyChanges(
  data: AllocationData,
  changes: PanelChange[],
  overridden: (debateId: string, adjudicatorId: string) => boolean = () => false
): AllocationData {
  const after = new Map(changes.map((c) => [c.debateId, c.after]));
  const names = new Map(data.adjudicators.map((a) => [a.id, a.name]));
  const added = new Map<string, Placement[]>();

  const venues = data.venues.map((venue) => ({
    ...venue,
    cells: venue.cells.map((cell) => {
      const seats = after.get(cell.debateId);
      if (!seats) return cell;
      const old = new Map(cell.seats.map((s) => [s.adjudicatorId, s]));
      for (const seat of seats) {
        if (!cell.timeslotId) continue;
        const list = added.get(seat.adjudicatorId) ?? [];
        list.push({
          debateId: cell.debateId,
          venueId: cell.venueId,
          venueName: cell.venueName,
          dayKey: cell.dayKey,
          timeslotId: cell.timeslotId,
          roomLabel: cell.roomLabel,
        });
        added.set(seat.adjudicatorId, list);
      }
      return {
        ...cell,
        seats: sortPanel(
          seats.map((seat) => ({
            ...seat,
            name: old.get(seat.adjudicatorId)?.name ?? names.get(seat.adjudicatorId) ?? "Unknown",
            overridden:
              old.get(seat.adjudicatorId)?.overridden ??
              overridden(cell.debateId, seat.adjudicatorId),
          }))
        ),
      };
    }),
  }));

  return {
    ...data,
    venues,
    adjudicators: data.adjudicators.map((adj) => ({
      ...adj,
      placements: [
        ...adj.placements.filter((p) => !after.has(p.debateId)),
        ...(added.get(adj.id) ?? []),
      ],
    })),
  };
}

export type CheckedChanges = {
  /** Set when the change cannot be made at all. */
  error: string | null;
  /** Problems an admin may accept, one per newly placed person and reason. */
  warnings: Array<{ debateId: string; adjudicatorId: string; text: string }>;
};

/** Judge a change by how the round would look afterwards. Only newly placed people are checked. */
export function checkChanges(data: AllocationData, changes: PanelChange[]): CheckedChanges {
  const result: CheckedChanges = { error: null, warnings: [] };
  const fail = (error: string) => ({ ...result, error });

  const cells = new Map(data.venues.flatMap((v) => v.cells.map((c) => [c.debateId, c])));
  const next = applyChanges(data, changes);
  const nextAdjs = new Map(next.adjudicators.map((a) => [a.id, a]));

  for (const change of changes) {
    const cell = cells.get(change.debateId);
    if (!cell) return fail("That debate is no longer in the draw. Refresh the page");
    if (panelKey(change.before) !== panelKey(toSeats(cell))) {
      return fail("Someone else has just changed this debate. Check it and try again");
    }
    const ids = change.after.map((s) => s.adjudicatorId);
    const twice = ids.find((id, i) => ids.indexOf(id) !== i);
    if (twice) {
      return fail(`${nextAdjs.get(twice)?.name ?? "Someone"} is already in room ${cell.roomLabel}`);
    }
    if (change.after.filter((s) => s.role === "chair").length > 1) {
      return fail("A debate can only have one chair");
    }

    const time = timeOf(data, cell.timeslotId);
    const old = new Set(change.before.map((s) => s.adjudicatorId));
    for (const id of ids.filter((x) => !old.has(x))) {
      const adj = nextAdjs.get(id);
      if (!adj) return fail("That adjudicator is not active");
      for (const issue of findIssues(adj, cell)) {
        const text = `${adj.name} ${describeIssue(issue, cell, time)}`;
        if (isFixed(issue)) return fail(text);
        result.warnings.push({ debateId: cell.debateId, adjudicatorId: id, text });
      }
    }
  }
  return result;
}

/** Collects edits to several panels, then lists the ones that ended up different. */
function draft(data: AllocationData) {
  const cells = new Map(data.venues.flatMap((v) => v.cells.map((c) => [c.debateId, c])));
  const panels = new Map<string, PanelSeat[]>();
  return {
    cell: (id: string) => cells.get(id),
    get: (id: string) => panels.get(id) ?? (cells.has(id) ? toSeats(cells.get(id)!) : null),
    set: (id: string, seats: PanelSeat[]) => void panels.set(id, seats),
    changes: (): PanelChange[] =>
      [...panels].flatMap(([debateId, after]) => {
        const before = toSeats(cells.get(debateId)!);
        return panelKey(before) === panelKey(after) ? [] : [{ debateId, before, after }];
      }),
  };
}

export type SeatRef = { debateId: string; adjudicatorId: string };

/**
 * Seat someone in one or more debates. A chair replaces the current chair. Someone already
 * judging at that time moves, and whoever they replace takes the seat they left.
 */
export function placeAdjudicator(
  data: AllocationData,
  adjudicatorId: string,
  targets: Array<{ debateId: string; role: AdjRole; replace?: string }>
): PanelChange[] {
  const d = draft(data);
  const adj = data.adjudicators.find((a) => a.id === adjudicatorId);
  for (const { debateId, role, replace } of targets) {
    const cell = d.cell(debateId);
    const panel = d.get(debateId);
    if (!cell || !panel || !adj) continue;

    const own = panel.find((s) => s.adjudicatorId === adjudicatorId);
    const out = panel.find(
      (s) => s !== own && (replace ? s.adjudicatorId === replace : role === "chair" && s.role === "chair")
    );
    const next = panel.filter((s) => s !== own && s !== out);
    next.push({ adjudicatorId, role });

    if (own) {
      if (out) next.push({ ...out, role: own.role });
    } else {
      const from = adj.placements.find(
        (p) =>
          p.debateId !== debateId && p.dayKey === cell.dayKey && p.timeslotId === cell.timeslotId
      );
      const oldPanel = from && d.get(from.debateId);
      const oldSeat = oldPanel?.find((s) => s.adjudicatorId === adjudicatorId);
      if (from && oldPanel && oldSeat) {
        d.set(
          from.debateId,
          oldPanel.flatMap((s) => (s !== oldSeat ? [s] : out ? [{ ...out, role: s.role }] : []))
        );
      }
    }
    d.set(debateId, next);
  }
  return d.changes();
}

/** Two people trade places, each taking the other's role. */
export function swapSeats(data: AllocationData, a: SeatRef, b: SeatRef): PanelChange[] {
  if (a.adjudicatorId === b.adjudicatorId) return [];
  const d = draft(data);
  const trade = (debateId: string) =>
    d.set(
      debateId,
      (d.get(debateId) ?? []).map((s) => {
        if (debateId === a.debateId && s.adjudicatorId === a.adjudicatorId) {
          return { ...s, adjudicatorId: b.adjudicatorId };
        }
        if (debateId === b.debateId && s.adjudicatorId === b.adjudicatorId) {
          return { ...s, adjudicatorId: a.adjudicatorId };
        }
        return s;
      })
    );
  for (const id of new Set([a.debateId, b.debateId])) if (d.cell(id)) trade(id);
  return d.changes();
}

/** Move one seat to another debate, taking the chair if it is empty. */
export function moveSeat(data: AllocationData, from: SeatRef, toDebateId: string): PanelChange[] {
  if (from.debateId === toDebateId) return [];
  const d = draft(data);
  const source = d.get(from.debateId);
  const target = d.get(toDebateId);
  const seat = source?.find((s) => s.adjudicatorId === from.adjudicatorId);
  if (!source || !target || !seat) return [];

  const chair = target.find((s) => s.role === "chair");
  if (seat.role === "chair" && chair) {
    return swapSeats(data, from, { debateId: toDebateId, adjudicatorId: chair.adjudicatorId });
  }
  const role = isJudge(seat.role) && !chair ? "chair" : seat.role;
  d.set(from.debateId, source.filter((s) => s !== seat));
  d.set(toDebateId, [...target, { ...seat, role }]);
  return d.changes();
}

/** Trade whole panels between pairs of debates. */
export function swapPanels(data: AllocationData, pairs: Array<[string, string]>): PanelChange[] {
  const d = draft(data);
  for (const [a, b] of pairs) {
    const [panelA, panelB] = [d.get(a), d.get(b)];
    if (!panelA || !panelB) continue;
    d.set(a, panelB);
    d.set(b, panelA);
  }
  return d.changes();
}

export function removeSeats(data: AllocationData, seats: SeatRef[]): PanelChange[] {
  const d = draft(data);
  for (const { debateId, adjudicatorId } of seats) {
    const panel = d.get(debateId);
    if (panel) d.set(debateId, panel.filter((s) => s.adjudicatorId !== adjudicatorId));
  }
  return d.changes();
}

export function clearPanels(data: AllocationData, debateIds: string[]): PanelChange[] {
  const d = draft(data);
  for (const id of debateIds) if (d.cell(id)) d.set(id, []);
  return d.changes();
}

export function undoChanges(changes: PanelChange[]): PanelChange[] {
  return changes.map((c) => ({ debateId: c.debateId, before: c.after, after: c.before }));
}
