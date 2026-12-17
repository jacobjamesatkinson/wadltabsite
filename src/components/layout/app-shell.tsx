import { ShellFrame } from "@/components/layout/shell-frame";
import type { ClientNavItem, NavItem, RoundNavItem } from "@/components/nav/nav-config";
import { hasPermission } from "@/lib/permissions";
import type { AuthContext } from "@/lib/permissions/types";

function toClientItems(items: NavItem[], ctx: AuthContext): ClientNavItem[] {
  return items
    .filter((item) => !item.permission || hasPermission(ctx, item.permission))
    .map(({ title, href, icon }) => ({ title, href, icon }));
}

export function AppShell({
  ctx,
  items,
  rounds,
  settingsItems,
  title,
  children,
}: {
  ctx: AuthContext;
  items: NavItem[];
  rounds?: RoundNavItem[];
  settingsItems?: NavItem[];
  title: string;
  children: React.ReactNode;
}) {
  return (
    <ShellFrame
      title={title}
      items={toClientItems(items, ctx)}
      rounds={rounds}
      settingsItems={settingsItems && toClientItems(settingsItems, ctx)}
      user={{ name: ctx.name, email: ctx.email }}
    >
      {children}
    </ShellFrame>
  );
}
