"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  HomeOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuOutlined,
  MenuUnfoldOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Button, Drawer, Dropdown, Layout } from "antd";
import { Breadcrumbs, CrumbProvider } from "@/components/layout/breadcrumbs";
import { SiteSearch } from "@/components/layout/site-search";
import { AppNav } from "@/components/nav/app-nav";
import type { NavEntry, RoundNavItem } from "@/components/nav/nav-config";
import { authClient } from "@/lib/auth/client";
import { cn } from "@/lib/utils";

type User = { name: string; email: string };

/** Sidebar, title bar and content area. The sidebar becomes a drawer below `lg`. */
export function ShellFrame({
  crumbRoot,
  items,
  rounds,
  user,
  search = false,
  children,
}: {
  /** First breadcrumb, for shells about one record. */
  crumbRoot?: string;
  items: NavEntry[];
  rounds?: RoundNavItem[];
  /** The signed-in person. Leave out where nobody is signed in, such as a team's private link. */
  user?: User;
  /** Show the site search, which only admins can use. */
  search?: boolean;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "b" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        if (window.matchMedia("(min-width: 1024px)").matches) setCollapsed((v) => !v);
        else setDrawerOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const sidebar = (narrow: boolean, footerButton?: React.ReactNode) => (
    <div className="flex h-full flex-col">
      <Link
        href="/"
        aria-label="WADL Tab home"
        className="flex h-16 shrink-0 items-center justify-center px-2"
      >
        <Image
          src="/wadl-logo.png"
          alt=""
          width={88}
          height={40}
          className={cn("object-contain", narrow ? "h-6 w-12" : "h-10 w-[88px]")}
          priority
        />
      </Link>
      <div className="-mt-1 min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
        <AppNav
          key={narrow ? "narrow" : "wide"}
          items={items}
          collapsed={narrow}
          onNavigate={() => setDrawerOpen(false)}
        />
      </div>
      <div
        className={cn(
          "flex shrink-0 items-center justify-between px-2 shadow-[inset_0_1px_0_#f0f0f0]",
          narrow ? "flex-col gap-1 py-1" : "h-10"
        )}
      >
        {footerButton}
        {user ? <UserMenu user={user} /> : null}
      </div>
    </div>
  );

  return (
    <CrumbProvider>
      <Layout hasSider className="min-h-screen">
        <Layout.Sider
          width={208}
          collapsedWidth={64}
          collapsed={collapsed}
          trigger={null}
          theme="light"
          className="sticky! top-0 z-20 h-screen shadow-[0_2px_8px_#00000026] max-lg:hidden!"
        >
          {sidebar(
            collapsed,
            <Button
              type="text"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
              title={collapsed ? "Expand navigation" : "Collapse navigation"}
            />
          )}
        </Layout.Sider>
        <Drawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          placement="left"
          size={260}
          closable={false}
          aria-label="Navigation"
          styles={{ body: { padding: 0 } }}
        >
          {sidebar(false)}
        </Drawer>
        <Layout className="min-w-0">
          <header className="sticky top-0 z-10 flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b bg-white px-4 py-[7px] lg:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <Button
                type="text"
                icon={<MenuOutlined />}
                onClick={() => setDrawerOpen(true)}
                aria-label="Open navigation"
                className="-ms-2 shrink-0 lg:hidden!"
              />
              <Breadcrumbs root={crumbRoot} items={items} rounds={rounds} />
            </div>
            {search ? (
              <div className="w-full sm:w-80 xl:w-[420px]">
                <SiteSearch />
              </div>
            ) : null}
          </header>
          <Layout.Content className="flex min-w-0 flex-col gap-4 p-4 pb-8">
            {children}
          </Layout.Content>
        </Layout>
      </Layout>
    </CrumbProvider>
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
          {
            key: "who",
            type: "group",
            label: (
              <span className="block max-w-60 leading-snug">
                <span className="block truncate text-sm font-semibold text-foreground">
                  {user.name}
                </span>
                <span className="block truncate text-xs">{user.email}</span>
              </span>
            ),
          },
          { type: "divider" },
          { key: "home", icon: <HomeOutlined />, label: "Home" },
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
      <Button
        type="text"
        icon={<UserOutlined />}
        aria-label={`Account menu for ${user.name}`}
        title={user.name}
      />
    </Dropdown>
  );
}
