"use client";

import { EmptyNote } from "@/components/empty-note";
import * as React from "react";
import { Card, Segmented, Tabs } from "antd";
import { RoundNav } from "@/components/round-nav";
import { PublicDrawDivisionTable } from "./public-draw-division-table";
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

export function PublicDrawListings({
  rows,
  roundMenus,
  currentRound,
  roundBasePath = "/",
  lockedInstitutions,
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
}) {
  const scopedRows = React.useMemo(
    () => filterByInstitutions(rows, lockedInstitutions),
    [rows, lockedInstitutions]
  );

  const scopedRoundMenus = React.useMemo(() => {
    const ids = new Set(scopedRows.map((r) => r.roundId));
    return roundMenus.filter((r) => ids.has(r.id));
  }, [roundMenus, scopedRows]);

  const [view, setView] = React.useState<"division" | "venue">("venue");
  const [divisionId, setDivisionId] = React.useState<string | null>(null);
  const [venueName, setVenueName] = React.useState<string | null>(null);
  const [localRound, setLocalRound] = React.useState<string | undefined>(currentRound);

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

  const venueDraw = useVenueDraw(roundRows);
  const activeVenue =
    venueDraw.venues.find((v) => v.name === venueName) ?? venueDraw.venues[0];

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
    divisionId && divisionGroups.some((d) => d.id === divisionId)
      ? divisionId
      : (divisionGroups[0]?.id ?? null);

  const activeDivision = divisionGroups.find((d) => d.id === activeDivisionId);
  const divisionRows = activeDivision?.rows ?? [];

  React.useEffect(() => {
    setDivisionId(null);
  }, [activeRound]);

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
            <div>
              <h1 className="text-xl font-bold">
                {activeRoundMeta?.name ?? "Draw"}
              </h1>
              <p className="text-sm text-muted-foreground">
                {lockedInstitutions?.length ? `${lockedInstitutions.join(", ")}: ` : ""}
                {view === "venue"
                  ? activeVenue
                    ? `${activeVenue.name}, ${activeVenue.rows.length} debate${activeVenue.rows.length === 1 ? "" : "s"}`
                    : "No matching debates"
                  : activeDivision
                    ? `${activeDivision.name}, ${activeDivision.rows.length} debate${activeDivision.rows.length === 1 ? "" : "s"}`
                    : "Select a division to view its draw"}
              </p>
            </div>

            <Segmented
              size="large"
              aria-label="Layout"
              value={view}
              onChange={setView}
              options={[
                { value: "venue", label: "By venue" },
                { value: "division", label: "By division" },
              ]}
            />
          </div>
          {view === "venue" && activeVenue ? (
            <Tabs
              className="mt-5!"
              aria-label="Venue"
              activeKey={activeVenue.name}
              onChange={setVenueName}
              items={venueDraw.venues.map(({ name }) => ({ key: name, label: name }))}
              styles={{ header: { marginBottom: 0 } }}
            />
          ) : null}
          {view === "division" && divisionGroups.length > 0 ? (
            <Tabs
              className="mt-5!"
              aria-label="Division"
              activeKey={activeDivisionId ?? undefined}
              onChange={setDivisionId}
              items={divisionGroups.map((group) => ({ key: group.id, label: group.name }))}
              styles={{ header: { marginBottom: 0 } }}
            />
          ) : null}
        </Card>

        {roundRows.length === 0 ? (
          <EmptyNote>No published debates for this round</EmptyNote>
        ) : view === "venue" ? (
          <PublicDrawVenueView
            draw={venueDraw}
            venue={activeVenue}
            hideInstitutionFilter={Boolean(lockedInstitutions?.length)}
          />
        ) : !activeDivision ? (
          <EmptyNote>No divisions in this round</EmptyNote>
        ) : (
          <PublicDrawDivisionTable
            rows={divisionRows}
            ariaLabel={`${activeDivision.name} draw`}
            idPrefix={activeDivision.id}
          />
        )}
      </div>
    </div>
  );
}
