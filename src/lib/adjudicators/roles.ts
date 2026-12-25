/** In the order a panel is listed. */
export const ADJ_ROLES = ["chair", "panellist", "trainee", "shadower"] as const;
export type AdjRole = (typeof ADJ_ROLES)[number];

export const ROLE_LABELS: Record<AdjRole, string> = {
  chair: "Chair",
  panellist: "Panellist",
  trainee: "Trainee",
  shadower: "Shadower",
};

/** Stored roles are plain text, so read anything unexpected as a panellist. */
export function toRole(role: string): AdjRole {
  return ADJ_ROLES.find((r) => r === role) ?? "panellist";
}

/** Chairs and panellists decide the debate and enter ballots. Trainees and shadowers only watch. */
export function isJudge(role: string): boolean {
  return role === "chair" || role === "panellist";
}

export function sortPanel<T extends { name: string; role: string }>(panel: T[]): T[] {
  return [...panel].sort(
    (a, b) =>
      ADJ_ROLES.indexOf(toRole(a.role)) - ADJ_ROLES.indexOf(toRole(b.role)) ||
      a.name.localeCompare(b.name)
  );
}

/** " (chair)" when it needs saying: a panellist, or a chair sitting alone, has no label. */
export function roleSuffix(role: string, panel: Array<{ role: string }>): string {
  if (role === "panellist") return "";
  if (role === "chair" && panel.length === 1) return "";
  return ` (${ROLE_LABELS[toRole(role)].toLowerCase()})`;
}

/** "Jane Smith (chair), Tom Lee, Amy Po (trainee)", or an empty string. */
export function panelNames(
  panel: Array<{ name: string; role: string }>,
  { judgesOnly = false }: { judgesOnly?: boolean } = {}
): string {
  const shown = sortPanel(judgesOnly ? panel.filter((p) => isJudge(p.role)) : panel);
  return shown.map((p) => `${p.name}${roleSuffix(p.role, shown)}`).join(", ");
}
