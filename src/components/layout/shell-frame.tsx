"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  HomeOutlined,
  LogoutOutlined,
  MenuOutlined,
  MoreOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Avatar, Button, Drawer, Dropdown, Layout } from "antd";
import { AppNav } from "@/components/nav/app-nav";
import type { ClientNavItem, RoundNavItem } from "@/components/nav/nav-config";
import { authClient } from "@/lib/auth/client";

type User = { name: string; email: string };

/** Sidebar, page bar and content area. The sidebar becomes a drawer below `lg`. */
export function ShellFrame({
  title,
  items,
  rounds,
  settingsItems,
  user,
  showAuthActions = true,
  children,
}: {
  title: string;
  items: ClientNavItem[];
  rounds?: RoundNavItem[];
  settingsItems?: ClientNavItem[];
  user: User;
  /** When false, the footer shows identity only (no log out) — used by team portals. */
  showAuthActions?: boolean;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const toggle = () => {
    if (window.matchMedia("(min-width: 1024px)").matches) setCollapsed((v) => !v);
    else setDrawerOpen((v) => !v);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "b" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const sidebar = (
    <div className="flex h-full flex-col">
      <p className="px-5 pt-4 pb-2 text-xs font-medium text-muted-foreground">{title}</p>
      <div className="min-h-0 flex-1 overflow-y-auto pb-4">
        <AppNav
          items={items}
          rounds={rounds}
          settingsItems={settingsItems}
          onNavigate={() => setDrawerOpen(false)}
        />
      </div>
      <div className="border-t p-2">
        {showAuthActions ? <UserMenu user={user} /> : <Identity user={user} />}
      </div>
    </div>
  );

  return (
    <Layout hasSider className="min-h-[calc(100vh-3.5rem-1px)]">
      <Layout.Sider
        width={264}
        collapsedWidth={0}
        collapsed={collapsed}
        trigger={null}
        theme="light"
        className="sticky! top-14 h-[calc(100vh-3.5rem-1px)] border-e max-lg:hidden!"
      >
        {collapsed ? null : sidebar}
      </Layout.Sider>
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        placement="left"
        size={288}
        title="WADL Tab"
        styles={{ body: { padding: 0 } }}
      >
        {sidebar}
      </Drawer>
      <Layout className="min-w-0">
        <div className="flex h-12 items-center gap-2 border-b px-3 md:px-5">
          <Button
            type="text"
            icon={<MenuOutlined />}
            onClick={toggle}
            aria-label="Toggle navigation"
          />
          <span className="truncate font-medium">{title}</span>
        </div>
        <Layout.Content className="flex min-w-0 flex-col gap-4 p-4 md:gap-6 md:p-6">
          {children}
        </Layout.Content>
      </Layout>
    </Layout>
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

function Identity({ user }: { user: User }) {
  return (
    <div className="flex min-w-0 items-center gap-2 px-2 py-1 text-start">
      <Avatar shape="square" className="shrink-0 bg-primary! text-foreground!">
        {initials(user.name) || <UserOutlined />}
      </Avatar>
      <div className="min-w-0 flex-1 leading-tight">
        <div className="truncate text-sm font-medium">{user.name}</div>
        <div className="truncate text-xs text-muted-foreground">{user.email}</div>
      </div>
    </div>
  );
}

function UserMenu({ user }: { user: User }) {
  const router = useRouter();
  return (
    <Dropdown
      trigger={["click"]}
      placement="topLeft"
      menu={{
        items: [
          { key: "home", icon: <HomeOutlined />, label: "Home" },
          { type: "divider" },
          { key: "logout", icon: <LogoutOutlined />, label: "Log out" },
        ],
        onClick: async ({ key }) => {
          if (key === "home") {
            router.push("/");
            return;
          }
          await authClient.signOut();
          router.push("/login");
          router.refresh();
        },
      }}
    >
      <Button type="text" block className="h-auto! justify-start! px-0! py-1!">
        <span className="min-w-0 flex-1">
          <Identity user={user} />
        </span>
        <MoreOutlined aria-label="Account menu" />
      </Button>
    </Dropdown>
  );
}
