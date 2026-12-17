"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { SearchOutlined } from "@ant-design/icons";
import { Input, Menu, type MenuProps } from "antd";
import { ROUND_STEPS, type ClientNavItem, type RoundNavItem } from "@/components/nav/nav-config";
import { NavIcon } from "@/components/nav/nav-icons";

type MenuItems = NonNullable<MenuProps["items"]>;

const MANAGE_ROUNDS_HREF = "/admin/settings/rounds";

const isWithin = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

const toMenuItem = ({ href, title, icon }: ClientNavItem) => ({
  key: href,
  icon: <NavIcon name={icon} />,
  label: <Link href={href}>{title}</Link>,
});

function roundsItem(rounds: RoundNavItem[]): MenuItems[number] {
  return {
    key: "rounds",
    icon: <NavIcon name="CalendarDays" />,
    label: "Rounds",
    children: [
      {
        key: MANAGE_ROUNDS_HREF,
        label: <Link href={MANAGE_ROUNDS_HREF}>Manage rounds</Link>,
      },
      ...(rounds.length === 0
        ? [{ key: "no-rounds", disabled: true, label: "No rounds yet" }]
        : rounds.map((round) => ({
            key: round.id,
            label: round.name,
            children: ROUND_STEPS.map((step) =>
              toMenuItem({ ...step, href: `/admin/rounds/${round.id}/${step.slug}` })
            ),
          }))),
    ],
  };
}

export function AppNav({
  items,
  rounds,
  settingsItems,
  onNavigate,
}: {
  items: ClientNavItem[];
  rounds?: RoundNavItem[];
  settingsItems?: ClientNavItem[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");

  const activeRound = rounds?.find((round) => isWithin(pathname, `/admin/rounds/${round.id}`));
  const activeStep = ROUND_STEPS.find((step) =>
    isWithin(pathname, `/admin/rounds/${activeRound?.id}/${step.slug}`)
  );
  const selectedKeys = [
    ...items
      .filter((item, i) => (i === 0 ? pathname === item.href : isWithin(pathname, item.href)))
      .map((item) => item.href),
    ...(settingsItems ?? [])
      .filter((item) =>
        item.href === "/admin/settings" ? pathname === item.href : isWithin(pathname, item.href)
      )
      .map((item) => item.href),
    ...(isWithin(pathname, MANAGE_ROUNDS_HREF) ? [MANAGE_ROUNDS_HREF] : []),
    ...(activeStep ? [`/admin/rounds/${activeRound?.id}/${activeStep.slug}`] : []),
  ];

  const mainItems = useMemo<MenuItems>(
    () => [...items.map(toMenuItem), ...(rounds ? [roundsItem(rounds)] : [])],
    [items, rounds]
  );
  const q = query.trim().toLowerCase();
  const visibleSettings = (settingsItems ?? []).filter((item) =>
    item.title.toLowerCase().includes(q)
  );

  const menuProps: MenuProps = {
    mode: "inline",
    inlineIndent: 16,
    selectedKeys,
    className: "border-e-0!",
    onClick: ({ key, domEvent }) => {
      // Mouse clicks land on the link itself; Enter lands on the menu item.
      if (domEvent.type === "keydown") router.push(key);
      onNavigate?.();
    },
  };

  return (
    <nav aria-label="Main">
      <Menu
        {...menuProps}
        items={mainItems}
        defaultOpenKeys={["rounds", ...(activeRound ? [activeRound.id] : [])]}
      />
      {settingsItems?.length ? (
        <div className="mt-2 border-t pt-3">
          <p className="px-5 text-xs font-medium text-muted-foreground">Settings</p>
          <div className="px-3 py-2">
            <Input
              allowClear
              size="small"
              prefix={<SearchOutlined />}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search settings…"
              aria-label="Search settings"
            />
          </div>
          {visibleSettings.length === 0 ? (
            <p className="px-5 py-1 text-xs text-muted-foreground">No matches</p>
          ) : (
            <Menu {...menuProps} items={visibleSettings.map(toMenuItem)} />
          )}
        </div>
      ) : null}
    </nav>
  );
}
