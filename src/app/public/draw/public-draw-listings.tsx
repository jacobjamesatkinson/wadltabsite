"use client";

import { EmptyNote } from "@/components/empty-note";
import * as React from "react";
import { Card, Segmented, Tabs } from "antd";
import { RoundNav } from "@/components/round-nav";
import {
  defaultDrawPrefs,
  writeDrawPrefs,
  type DrawPrefs,
} from "@/lib/draw-prefs";
import { PublicDrawDivisionTable, type DivisionTableState } from "./public-draw-division-table";
import { PublicDrawVenueView, useVenueDraw } from "./public-draw-venue-view";
import type { PublicDrawRow, RoundMenuItem } from "./types";

function filterByInstitutions(rows: PublicDrawRow[], lockedInstitutions?: string[]) {
  if (!lockedInstitutions?.length) return rows;
  const allowed = new Set(lockedInstitutions);
  return rows.filter((r) => r.institutions.some((name) => allowed.has(name)));
}

function roundHref(basePath: string, roundId: string) {
  if (basePath === "/" || basePath === "") return `/?round=${roundId}`;
  const sep = basePath.includes("?") ? "&" : "?";
  return `${basePath}${sep}round=${roundId}`;
}

function divisionState(prefs: DrawPrefs): DivisionTableState {
  return {
    venues: prefs.divisionVenues,
    dates: prefs.divisionDates,
    timeslots: prefs.divisionTimeslots,
    institutions: prefs.divisionInstitutions,
    search: prefs.divisionSearch,
    sorting: prefs.divisionSorting,
    hidden: prefs.divisionHidden,
  };
}

export function PublicDrawListings({
  rows,
  roundMenus,
  currentRound,
  roundBasePath = "/",
  lockedInstitutions,
  prefs: saved = defaultDrawPrefs,
}: {
  rows: PublicDrawRow[];
  roundMenus: RoundMenuItem[];
  currentRound?: string;
  /**
   * Path used for round sidebar links (e.g. "/" or "/coordinator/draw").
   * Pass `null` to keep round selection in component state (no URL sync).
   */
  roundBasePath?: string | null;
  /** Only show debates involving these institutions; hides the institution filter. */
  lockedInstitutions?: string[];
  /** Filters, sorts and view choices saved from last time. */
  prefs?: DrawPrefs;
}) {
  const scopedRows = React.useMemo(
    () => filterByInstitutions(rows, lockedInstitutions),
    [rows, lockedInstitutions]
  );

  const scopedRoundMenus = React.useMemo(() => {
    const ids = new Set(scopedRows.map((r) => r.roundId));
    return roundMenus.filter((r) => ids.has(r.id));
  }, [roundMenus, scopedRows]);

  const [prefs, setPrefs] = React.useState(saved);
  const [localRound, setLocalRound] = React.useState<string | undefined>(currentRound);
  const skipSave = React.useRef(true);

  React.useEffect(() => {
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    writeDrawPrefs(prefs);
  }, [prefs]);

  const patch = (next: Partial<DrawPrefs>) => setPrefs((current) => ({ ...current, ...next }));

  const requestedRound = roundBasePath == null ? (localRound ?? currentRound) : currentRound;

  const activeRound =
    requestedRound && scopedRoundMenus.some((r) => r.id === requestedRound)
      ? requestedRound
      : scopedRoundMenus[0]?.id;
  const activeRoundMeta = scopedRoundMenus.find((r) => r.id === activeRound);

  const roundRows = React.useMemo(
    () => (activeRound ? scopedRows.filter((r) => r.roundId === activeRound) : scopedRows),
    [scopedRows, activeRound]
  );

  const venueDraw = useVenueDraw(roundRows, {
    divisions: prefs.venueDivisions,
    institutions: prefs.venueInstitutions,
    teamQuery: prefs.teamQuery,
    setDivisions: (venueDivisions) => patch({ venueDivisions }),
    setInstitutions: (venueInstitutions) => patch({ venueInstitutions }),
    setTeamQuery: (teamQuery) => patch({ teamQuery }),
  });
  const activeVenue =
    venueDraw.venues.find((v) => v.name === prefs.venue) ?? venueDraw.venues[0];

  const divisionGroups = React.useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; sort: number; rows: PublicDrawRow[] }
    >();
    for (const row of roundRows) {
      const existing = map.get(row.divisionId);
      if (existing) {
        existing.rows.push(row);
      } else {
        map.set(row.divisionId, {
          id: row.divisionId,
          name: row.divisionName,
          sort: row.divisionSort,
          rows: [row],
        });
      }
    }
    return [...map.values()].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  }, [roundRows]);

  const activeDivisionId =
    prefs.division && divisionGroups.some((d) => d.id === prefs.division)
      ? prefs.division
      : (divisionGroups[0]?.id ?? null);

  const activeDivision = divisionGroups.find((d) => d.id === activeDivisionId);
  const divisionRows = activeDivision?.rows ?? [];

  const onDivisionState = React.useCallback((next: DivisionTableState) => {
    setPrefs((current) => ({
      ...current,
      divisionVenues: next.venues,
      divisionDates: next.dates,
      divisionTimeslots: next.timeslots,
      divisionInstitutions: next.institutions,
      divisionSearch: next.search,
      divisionSorting: next.sorting,
      divisionHidden: next.hidden,
    }));
  }, []);

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
      <RoundNav
        label="Draws by round"
        emptyText="No published draws yet"
        rounds={scopedRoundMenus}
        activeRoundId={activeRound ?? null}
        links={
          roundBasePath == null
            ? undefined
            : Object.fromEntries(
                scopedRoundMenus.map(({ id }) => [id, roundHref(roundBasePath, id)])
              )
        }
        onSelect={setLocalRound}
      />

      <div className="min-w-0 space-y-4">
        <Card>
          <div className="space-y-3">
            <h1 className="text-xl font-bold">{activeRoundMeta?.name ?? "Draw"}</h1>

            <Segmented
              size="large"
              aria-label="Layout"
              value={prefs.view}
              onChange={(view) => patch({ view: view as DrawPrefs["view"] })}
              options={[
                { value: "venue", label: "By venue" },
                { value: "division", label: "By division" },
              ]}
            />
          </div>
          {prefs.view === "venue" && activeVenue ? (
            <Tabs
              className="mt-5!"
              aria-label="Venue"
              activeKey={activeVenue.name}
              onChange={(venue) => patch({ venue })}
              items={venueDraw.venues.map(({ name }) => ({ key: name, label: name }))}
              styles={{ header: { marginBottom: 0 } }}
            />
          ) : null}
          {prefs.view === "division" && divisionGroups.length > 0 ? (
            <Tabs
              className="mt-5!"
              aria-label="Division"
              activeKey={activeDivisionId ?? undefined}
              onChange={(division) => patch({ division })}
              items={divisionGroups.map((group) => ({ key: group.id, label: group.name }))}
              styles={{ header: { marginBottom: 0 } }}
            />
          ) : null}
        </Card>

        {roundRows.length === 0 ? (
          <EmptyNote>No published debates for this round</EmptyNote>
        ) : prefs.view === "venue" ? (
          <PublicDrawVenueView
            draw={venueDraw}
            venue={activeVenue}
            hideInstitutionFilter={Boolean(lockedInstitutions?.length)}
            sortKey={prefs.venueSort}
            sortDesc={prefs.venueSortDesc}
            onSort={(venueSort, venueSortDesc) => patch({ venueSort, venueSortDesc })}
          />
        ) : !activeDivision ? (
          <EmptyNote>No divisions in this round</EmptyNote>
        ) : (
          <PublicDrawDivisionTable
            rows={divisionRows}
            ariaLabel={`${activeDivision.name} draw`}
            state={divisionState(prefs)}
            onState={onDivisionState}
            hideInstitutionFilter={Boolean(lockedInstitutions?.length)}
          />
        )}
      </div>
    </div>
  );
}
