import { ShellFrame } from "@/components/layout/shell-frame";
import type { ClientNavItem } from "@/components/nav/nav-config";

export function TeamPortalShell({
  title,
  items,
  teamLabel,
  children,
}: {
  title: string;
  items: ClientNavItem[];
  teamLabel: string;
  children: React.ReactNode;
}) {
  return (
    <ShellFrame
      title={title}
      items={items}
      user={{ name: teamLabel, email: "Private team link" }}
      showAuthActions={false}
    >
      {children}
    </ShellFrame>
  );
}
