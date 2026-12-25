export const DRAW_PREFS_COOKIE = "wadl-draw";

export type DrawView = "venue" | "division";

export type VenueSortKey = "divisionSort" | "room" | "affirmative" | "negative" | "comments";

export type DivisionSortKey =
  | "venue"
  | "date"
  | "timeslot"
  | "room"
  | "affirmative"
  | "negative"
  | "comments";

/** Draw filters, sorts and view choices, kept so a reload shows the same page. */
export type DrawPrefs = {
  view: DrawView;
  venue: string | null;
  division: string | null;
  venueDivisions: string[];
  venueInstitutions: string[];
  teamQuery: string;
  venueSort: VenueSortKey;
  venueSortDesc: boolean;
  divisionVenues: string[];
  divisionDates: string[];
  divisionTimeslots: string[];
  divisionInstitutions: string[];
  divisionSearch: string;
  divisionSorting: Array<{ id: DivisionSortKey; desc: boolean }>;
  divisionHidden: string[];
};

export const defaultDrawPrefs: DrawPrefs = {
  view: "venue",
  venue: null,
  division: null,
  venueDivisions: [],
  venueInstitutions: [],
  teamQuery: "",
  venueSort: "room",
  venueSortDesc: false,
  divisionVenues: [],
  divisionDates: [],
  divisionTimeslots: [],
  divisionInstitutions: [],
  divisionSearch: "",
  divisionSorting: [{ id: "timeslot", desc: false }],
  divisionHidden: [],
};

const VENUE_SORTS = new Set<VenueSortKey>([
  "divisionSort",
  "room",
  "affirmative",
  "negative",
  "comments",
]);
const DIVISION_SORTS = new Set<DivisionSortKey>([
  "venue",
  "date",
  "timeslot",
  "room",
  "affirmative",
  "negative",
  "comments",
]);
const DIVISION_COLUMNS = new Set([
  "venue",
  "date",
  "timeslot",
  "room",
  "affirmative",
  "negative",
  "comments",
]);

function strings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is string => typeof item === "string" && item.length > 0))].slice(
    0,
    40
  );
}

function text(value: unknown): string {
  return typeof value === "string" ? value.slice(0, 80) : "";
}

function optional(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 && value.length <= 80 ? value : null;
}

function divisionSorting(value: Partial<DrawPrefs> & { divisionSort?: unknown; divisionSortDesc?: unknown }) {
  if (Array.isArray(value.divisionSorting)) {
    const seen = new Set<string>();
    const next: DrawPrefs["divisionSorting"] = [];
    for (const item of value.divisionSorting) {
      if (!item || typeof item !== "object") continue;
      const id = "id" in item ? item.id : null;
      if (typeof id !== "string" || !DIVISION_SORTS.has(id as DivisionSortKey) || seen.has(id)) continue;
      seen.add(id);
      next.push({ id: id as DivisionSortKey, desc: "desc" in item && item.desc === true });
    }
    return next;
  }
  if (DIVISION_SORTS.has(value.divisionSort as DivisionSortKey)) {
    return [{ id: value.divisionSort as DivisionSortKey, desc: value.divisionSortDesc === true }];
  }
  return defaultDrawPrefs.divisionSorting;
}

/** Read a saved cookie. Anything missing or unexpected falls back to the defaults. */
export function parseDrawPrefs(raw: string | undefined): DrawPrefs {
  if (!raw) return defaultDrawPrefs;
  try {
    const value = JSON.parse(raw) as Partial<DrawPrefs>;
    return {
      view: value.view === "division" ? "division" : "venue",
      venue: optional(value.venue),
      division: optional(value.division),
      venueDivisions: strings(value.venueDivisions),
      venueInstitutions: strings(value.venueInstitutions),
      teamQuery: text(value.teamQuery),
      venueSort: VENUE_SORTS.has(value.venueSort as VenueSortKey)
        ? (value.venueSort as VenueSortKey)
        : "room",
      venueSortDesc: value.venueSortDesc === true,
      divisionVenues: strings(value.divisionVenues),
      divisionDates: strings(value.divisionDates),
      divisionTimeslots: strings(value.divisionTimeslots),
      divisionInstitutions: strings(value.divisionInstitutions),
      divisionSearch: text(value.divisionSearch),
      divisionSorting: divisionSorting(value),
      divisionHidden: strings(value.divisionHidden).filter((id) => DIVISION_COLUMNS.has(id)),
    };
  } catch {
    return defaultDrawPrefs;
  }
}

export function serializeDrawPrefs(prefs: DrawPrefs): string {
  return JSON.stringify(prefs);
}

/** Save on this browser for a year. */
export function writeDrawPrefs(prefs: DrawPrefs) {
  const value = encodeURIComponent(serializeDrawPrefs(prefs));
  document.cookie = `${DRAW_PREFS_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax`;
}
