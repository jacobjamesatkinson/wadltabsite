import { ShellFrame } from "@/components/layout/shell-frame";
import type { NavItem } from "@/components/nav/nav-config";

export function TeamPortalShell({
  items,
  teamLabel,
  children,
}: {
  items: NavItem[];
  teamLabel: string;
  children: React.ReactNode;
}) {
  return (
    <ShellFrame crumbRoot={teamLabel} items={items}>
      {children}
    </ShellFrame>
  );
}
