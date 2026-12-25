"use client";

import { createContext, Fragment, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  findActiveItem,
  ROUND_STEPS,
  type NavEntry,
  type RoundNavItem,
} from "@/components/nav/nav-config";

type Crumb = { label: string; href?: string };

const LabelContext = createContext<string | null>(null);
const SetLabelContext = createContext<(label: string | null) => void>(() => {});

export function CrumbProvider({ children }: { children: React.ReactNode }) {
  const [label, setLabel] = useState<string | null>(null);
  return (
    <SetLabelContext.Provider value={setLabel}>
      <LabelContext.Provider value={label}>{children}</LabelContext.Provider>
    </SetLabelContext.Provider>
  );
}

/** Put on a page to add its record name to the end of the breadcrumb. */
export function PageCrumb({ label }: { label: string }) {
  const setLabel = useContext(SetLabelContext);
  useEffect(() => {
    setLabel(label);
    return () => setLabel(null);
  }, [label, setLabel]);
  return null;
}

export function Breadcrumbs({
  root,
  items,
  rounds,
}: {
  /** First crumb, for shells about one record such as a team's private link. */
  root?: string;
  items: NavEntry[];
  rounds?: RoundNavItem[];
}) {
  const pathname = usePathname();
  const pageLabel = useContext(LabelContext);
  const section = findActiveItem(items, pathname);

  const crumbs: Crumb[] = [];
  if (root) crumbs.push({ label: root });
  if (section) crumbs.push({ label: section.title, href: section.href });
  const round = rounds?.find((r) => pathname.startsWith(`/admin/rounds/${r.id}/`));
  if (round) {
    const base = `/admin/rounds/${round.id}`;
    crumbs.push({ label: round.name, href: base });
    const step = ROUND_STEPS.find((s) => pathname.startsWith(`${base}/${s.slug}`));
    if (step) crumbs.push({ label: step.title, href: `${base}/${step.slug}` });
  }
  if (pageLabel) crumbs.push({ label: pageLabel });

  return (
    <nav aria-label="Breadcrumb" className="min-w-0 truncate text-sm leading-[22px]">
      {crumbs.map((crumb, i) => {
        const last = i === crumbs.length - 1;
        return (
          <Fragment key={`${i}-${crumb.label}`}>
            {i > 0 ? (
              <span aria-hidden className="px-2 text-muted-foreground">
                /
              </span>
            ) : null}
            {last ? (
              <span aria-current="page">{crumb.label}</span>
            ) : crumb.href ? (
              <Link
                href={crumb.href}
                className="text-muted-foreground! no-underline! hover:text-foreground!"
              >
                {crumb.label}
              </Link>
            ) : (
              <span className="text-muted-foreground">{crumb.label}</span>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}
