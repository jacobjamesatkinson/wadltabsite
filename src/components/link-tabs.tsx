"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Tabs } from "antd";

/** Tabs that are links, so the selected tab lives in the URL. */
export function LinkTabs({
  items,
  activeHref,
  ariaLabel,
}: {
  items: { href: string; label: React.ReactNode }[];
  activeHref?: string;
  ariaLabel: string;
}) {
  const router = useRouter();
  return (
    <nav aria-label={ariaLabel} className="min-w-0">
      <Tabs
        activeKey={activeHref}
        // Mouse clicks land on the link; this covers the keyboard.
        onChange={(href) => router.push(href)}
        items={items.map(({ href, label }) => ({
          key: href,
          label: (
            <Link href={href} className="text-inherit! no-underline!">
              {label}
            </Link>
          ),
        }))}
        styles={{ header: { marginBottom: 0 } }}
      />
    </nav>
  );
}
