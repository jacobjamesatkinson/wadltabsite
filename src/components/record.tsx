import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Building blocks shared by the team, adjudicator and debate record pages. */

export function Field({
  label,
  title,
  strong,
  children,
}: {
  label: string;
  /** Longer explanation of a short label, shown on hover. */
  title?: string;
  strong?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col items-start gap-1 leading-[normal]",
        strong ? "whitespace-nowrap" : "flex-1"
      )}
    >
      <dt className="text-xs text-muted-foreground" title={title}>
        {label}
      </dt>
      <dd className={cn("m-0 max-w-full text-sm", strong && "font-medium")}>{children}</dd>
    </div>
  );
}

export function Row({ line, children }: { line?: boolean; children: ReactNode }) {
  return (
    <dl className={cn("m-0 flex w-full items-start gap-4 py-2.5", line && "border-b")}>
      {children}
    </dl>
  );
}

export function DetailCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-1 rounded-lg bg-white p-4">
      <h2 className="text-[15px] leading-[normal] font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function EmailLink({ email }: { email: string }) {
  return (
    <a
      href={`mailto:${email}`}
      title={email}
      className="block max-w-full truncate rounded-xl bg-link-tint px-2 py-0.5 text-[13px] text-link! no-underline! hover:underline!"
    >
      {email}
    </a>
  );
}

export const none = <span className="text-muted-foreground">Not provided</span>;
export const dash = <span className="text-muted-foreground">—</span>;
