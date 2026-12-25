import { ShellFrame } from "@/components/layout/shell-frame";
import { isNavGroup, type NavEntry, type RoundNavItem } from "@/components/nav/nav-config";
import { hasPermission } from "@/lib/permissions";
import type { AuthContext } from "@/lib/permissions/types";

/** Leaves out pages this person cannot open, and groups left empty by that. */
function visibleItems(entries: NavEntry[], ctx: AuthContext): NavEntry[] {
  return entries.flatMap((entry): NavEntry[] => {
    if (!isNavGroup(entry)) {
      return !entry.permission || hasPermission(ctx, entry.permission) ? [entry] : [];
    }
    const children = entry.children.filter(
      (item) => !item.permission || hasPermission(ctx, item.permission)
    );
    return children.length > 0 ? [{ ...entry, children }] : [];
  });
}

export function AppShell({
  ctx,
  items,
  rounds,
  children,
}: {
  ctx: AuthContext;
  items: NavEntry[];
  rounds?: RoundNavItem[];
  children: React.ReactNode;
}) {
  return (
    <ShellFrame
      items={visibleItems(items, ctx)}
      rounds={rounds}
      user={{ name: ctx.name, email: ctx.email }}
      search={hasPermission(ctx, "admin:manage")}
    >
      {children}
    </ShellFrame>
  );
}
