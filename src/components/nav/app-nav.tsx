"use client";

import { useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, type MenuProps } from "antd";
import {
  findActiveItem,
  isNavGroup,
  type NavEntry,
  type NavItem,
} from "@/components/nav/nav-config";
import { NavIcon } from "@/components/nav/nav-icons";

const toMenuItem = ({ href, title, icon }: NavItem) => ({
  key: href,
  icon: icon ? <NavIcon name={icon} /> : undefined,
  label: <Link href={href}>{title}</Link>,
});

export function AppNav({
  items,
  collapsed = false,
  onNavigate,
}: {
  items: NavEntry[];
  /** Icons only; groups open as flyouts. */
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const active = findActiveItem(items, pathname);

  const menuItems = useMemo<MenuProps["items"]>(
    () =>
      items.map((entry) =>
        isNavGroup(entry)
          ? {
              key: entry.title,
              icon: <NavIcon name={entry.icon} />,
              label: entry.title,
              children: entry.children.map(toMenuItem),
            }
          : toMenuItem(entry)
      ),
    [items]
  );

  return (
    <nav aria-label="Main">
      <Menu
        mode="inline"
        inlineIndent={20}
        inlineCollapsed={collapsed}
        className="site-nav border-e-0!"
        items={menuItems}
        selectedKeys={active ? [active.href] : []}
        defaultOpenKeys={collapsed ? [] : items.filter(isNavGroup).map((group) => group.title)}
        onClick={({ key, domEvent }) => {
          // Mouse clicks land on the link itself; Enter lands on the menu item.
          if (domEvent.type === "keydown") router.push(key);
          onNavigate?.();
        }}
      />
    </nav>
  );
}
