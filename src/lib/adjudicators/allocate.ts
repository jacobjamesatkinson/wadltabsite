import type { AllocationAdjudicator, AllocationCell, AllocationData } from "./load";
import { isJudge } from "./roles";
import { compareFit, compareStrength, findIssues, fitFor, type PanelChange, type PanelSeat } from "./rules";

/**
 * Fill a venue's empty seats, leaving everyone already placed where they are.
 *
 * In each timeslot the best people who are free judge, and the highest rated of them takes
 * the strongest room. "Best" is ranked the same way in every timeslot, so the same people
 * stay all night unless they are unavailable or someone better can only do part of it.
 */
export function allocateVenue(
  data: AllocationData,
  venueId: string
): { changes: PanelChange[]; unfilled: number } {
  const venue = data.venues.find((v) => v.id === venueId);
  if (!venue) return { changes: [], unfilled: 0 };

  const people = data.adjudicators
    .map((adj) => fitFor(adj, venue))
    .sort(compareFit)
    .map((fit) => fit.adj);
  const panels = new Map<string, PanelSeat[]>(
    venue.cells.map((c) => [
      c.debateId,
      c.seats.map(({ adjudicatorId, role }) => ({ adjudicatorId, role })),
    ])
  );
  /** Between equally strong rooms, people stay where they are. */
  const lastRoom = new Map<string, string | null>();
  for (const cell of venue.cells) {
    for (const seat of cell.seats) lastRoom.set(seat.adjudicatorId, cell.roomId);
  }

  const judges = (cell: AllocationCell) =>
    panels.get(cell.debateId)!.filter((s) => isJudge(s.role)).length;
  const chaired = (cell: AllocationCell) =>
    panels.get(cell.debateId)!.some((s) => s.role === "chair");
  const canJudge = (adj: AllocationAdjudicator, cell: AllocationCell) =>
    findIssues(adj, cell).length === 0;

  let unfilled = 0;
  for (const slot of data.timeslots) {
    const cells = venue.cells.filter((c) => c.timeslotId === slot.id).sort(compareStrength);
    const busy = new Set(cells.flatMap((c) => c.seats.map((s) => s.adjudicatorId)));

    // Every room gets a chair before any gets a panellist.
    for (let seat = 1; seat <= Math.max(1, data.panelSize); seat++) {
      const open = cells.filter((c) => judges(c) < seat || (seat === 1 && !chaired(c)));
      const free = people.filter((a) => !busy.has(a.id) && open.some((c) => canJudge(a, c)));
      const working = free
        .slice(0, open.length)
        .sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
      const kept = new Set(working.map((a) => lastRoom.get(a.id)));

      // Anyone after `working` only matters when a conflict leaves a room without a judge.
      for (const adj of [...working, ...free.slice(open.length)]) {
        const options = open.filter((c) => canJudge(adj, c));
        const best = options[0];
        if (!best) continue;
        const equal = options.filter(
          (c) => c.strength === best.strength && c.bracket === best.bracket
        );
        const cell =
          equal.find((c) => c.roomId !== null && c.roomId === lastRoom.get(adj.id)) ??
          equal.find((c) => !kept.has(c.roomId)) ??
          best;
        panels.get(cell.debateId)!.push({
          adjudicatorId: adj.id,
          role: chaired(cell) ? "panellist" : "chair",
        });
        busy.add(adj.id);
        lastRoom.set(adj.id, cell.roomId);
        open.splice(open.indexOf(cell), 1);
      }
      unfilled += open.length;
    }
  }
  unfilled += venue.cells.filter((c) => !c.timeslotId && c.seats.length === 0).length;

  const changes = venue.cells.flatMap((cell) => {
    const after = panels.get(cell.debateId)!;
    const before = after.slice(0, cell.seats.length);
    return after.length > before.length ? [{ debateId: cell.debateId, before, after }] : [];
  });
  return { changes, unfilled };
}
