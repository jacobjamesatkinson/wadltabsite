import type { Permission } from "@/lib/permissions/types";

/** Icon names only — icon components cannot cross the Server/Client boundary. */
export type NavIconName =
  | "LayoutDashboard"
  | "Trophy"
  | "CalendarDays"
  | "Users"
  | "School"
  | "Gavel"
  | "MapPin"
  | "ClipboardList"
  | "Shield"
  | "ScrollText"
  | "Settings"
  | "Building2"
  | "Clock"
  | "ListChecks"
  | "UserCircle"
  | "Eye"
  | "Shuffle"
  | "CheckCircle2"
  | "Upload"
  | "Form"
  | "Table"
  | "Warning";

export type NavItem = {
  title: string;
  href: string;
  icon?: NavIconName;
  permission?: Permission;
  /** Other paths that belong to this item, so it stays selected there. */
  also?: string[];
  /** Selected only on `href` itself, not on pages below it. */
  exact?: boolean;
};

export type NavGroup = { title: string; icon: NavIconName; children: NavItem[] };

export type NavEntry = NavItem | NavGroup;

export const isNavGroup = (entry: NavEntry): entry is NavGroup => "children" in entry;

const isWithin = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/** The item for the current page: the one with the longest matching path. */
export function findActiveItem(entries: NavEntry[], pathname: string): NavItem | undefined {
  let best: { item: NavItem; length: number } | undefined;
  for (const item of entries.flatMap((e) => (isNavGroup(e) ? e.children : [e]))) {
    for (const href of [item.href, ...(item.also ?? [])]) {
      const matches = item.exact ? pathname === href : isWithin(pathname, href);
      if (matches && href.length > (best?.length ?? 0)) best = { item, length: href.length };
    }
  }
  return best?.item;
}

export type RoundNavItem = {
  id: string;
  name: string;
  number: number;
};

export const ROUND_STEPS = [
  {
    title: "Availability",
    slug: "availability",
    icon: "CheckCircle2" as const,
  },
  { title: "Draw", slug: "draw", icon: "Shuffle" as const },
  { title: "Adjudicators", slug: "adjudicators", icon: "Gavel" as const },
  { title: "Display", slug: "display", icon: "Eye" as const },
  { title: "Results", slug: "results", icon: "ClipboardList" as const },
] as const;

export const adminNav: NavEntry[] = [
  { title: "Overview", href: "/admin", icon: "LayoutDashboard", exact: true },
  {
    title: "Participants",
    icon: "Form",
    children: [
      { title: "Teams", href: "/admin/teams", permission: "teams:manage_all" },
      { title: "Institutions", href: "/admin/institutions", permission: "institutions:manage" },
      { title: "Adjudicators", href: "/admin/adjudicators", permission: "adjudicators:manage" },
    ],
  },
  {
    title: "Records",
    icon: "Trophy",
    children: [
      { title: "Teams", href: "/admin/records/teams" },
      { title: "Speakers", href: "/admin/records/speakers" },
    ],
  },
  {
    title: "Setup",
    icon: "Table",
    children: [
      { title: "Venues", href: "/admin/venues", permission: "venues:manage" },
      { title: "Timeslots", href: "/admin/timeslots", permission: "competitions:manage" },
      { title: "Divisions", href: "/admin/settings/divisions", permission: "competitions:manage" },
    ],
  },
  {
    title: "Postponements",
    href: "/admin/postponements",
    icon: "ScrollText",
    permission: "postponements:review",
  },
  {
    title: "Rounds",
    href: "/admin/settings/rounds",
    icon: "CheckCircle2",
    also: ["/admin/rounds"],
  },
  { title: "Settings", href: "/admin/settings", icon: "Warning", also: ["/admin/audit"] },
  { title: "Accounts", href: "/admin/accounts", icon: "UserCircle", permission: "accounts:manage" },
];

/** Pages under Settings, shown as tabs at the top of each. */
export const SETTINGS_TABS = [
  { label: "General", href: "/admin/settings" },
  { label: "Importer", href: "/admin/settings/importer" },
  { label: "Audit log", href: "/admin/audit" },
];

export const coordinatorNav: NavItem[] = [
  { title: "Overview", href: "/coordinator", icon: "LayoutDashboard", exact: true },
  { title: "My institutions", href: "/coordinator/institutions", icon: "Building2" },
  { title: "My teams", href: "/coordinator/teams", icon: "Users" },
  { title: "Draw", href: "/coordinator/draw", icon: "CalendarDays" },
  { title: "Results", href: "/coordinator/results", icon: "ClipboardList" },
  { title: "Postponements", href: "/coordinator/postponements", icon: "Clock" },
];

export const adjudicatorNav: NavItem[] = [
  { title: "Today", href: "/adjudicator", icon: "LayoutDashboard", exact: true },
  { title: "My assignments", href: "/adjudicator/assignments", icon: "ListChecks" },
  { title: "Availability", href: "/adjudicator/availability", icon: "CalendarDays" },
  { title: "Ballots", href: "/adjudicator/ballots", icon: "ClipboardList" },
  { title: "Profile", href: "/adjudicator/profile", icon: "UserCircle" },
];

export const haNav: NavItem[] = [
  { title: "Overview", href: "/ha", icon: "LayoutDashboard", exact: true },
  { title: "Venue management", href: "/ha/venues", icon: "MapPin" },
  { title: "Draw & assignments", href: "/ha/draw", icon: "CalendarDays" },
  { title: "Ballots", href: "/ha/ballots", icon: "ClipboardList" },
];
