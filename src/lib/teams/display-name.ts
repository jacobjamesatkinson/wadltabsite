export type TeamNameParts = {
  name: string;
  institutionId?: string | null;
};

export type InstitutionNameParts = {
  shortName: string;
  name?: string;
};

/** Display label used in draws and most lists: "PMOD 1", or freeform if unbound. */
export function formatTeamDisplayName(
  team: TeamNameParts,
  institution?: InstitutionNameParts | null
): string {
  if (team.institutionId && institution?.shortName) {
    const raw = team.name.trim();
    if (/^\d+$/.test(raw)) {
      return `${institution.shortName} ${raw}`;
    }
    const trailingNumber = raw.match(/(\d+)\s*$/)?.[1];
    if (trailingNumber) {
      return `${institution.shortName} ${trailingNumber}`;
    }
    return `${institution.shortName} ${raw}`;
  }
  return team.name;
}

export function buildTeamIdentifier(
  teamName: string,
  institution?: InstitutionNameParts | null
): string {
  if (institution?.shortName) {
    return `${institution.shortName}-${teamName}`.toUpperCase().replace(/\s+/g, "");
  }
  return teamName.toUpperCase().replace(/\s+/g, "-");
}

/**
 * Words a team can be found by: the shown name, the full institution name, and the
 * short name, each with the team number. "PMOD 5" and "Perth Modern 5" both match.
 */
export function teamSearchText(
  display: string,
  team?: TeamNameParts | null,
  institution?: InstitutionNameParts | null
): string {
  const parts = [display];
  if (institution?.name) parts.push(institution.name);
  if (institution?.shortName) parts.push(institution.shortName);
  const number = team?.name.trim();
  if (institution && number) {
    if (institution.name) parts.push(`${institution.name} ${number}`);
    if (institution.shortName) parts.push(`${institution.shortName} ${number}`);
  } else if (number) {
    parts.push(number);
  }
  return parts.filter(Boolean).join(" ");
}

/**
 * True when every word of the query appears in the team's search text.
 * A number must match a whole team number, so "5" does not match "15".
 * Other words may match part of a name, so "Modern" finds Perth Modern School.
 */
export function matchesTeamSearch(searchText: string, query: string): boolean {
  const hay = searchText.toLowerCase().replace(/\s+/g, " ").trim();
  const q = query.toLowerCase().replace(/\s+/g, " ").trim();
  if (!q) return true;
  if (hay.includes(q)) return true;
  const words = hay.split(" ");
  return q.split(" ").every((part) =>
    /^\d+$/.test(part) ? words.includes(part) : hay.includes(part)
  );
}

/** Natural order: "CCGS 2" before "CCGS 10". */
export function compareTeamNames(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}
