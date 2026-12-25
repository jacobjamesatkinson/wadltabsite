import { requirePerm } from "@/lib/auth/session";
import { adminNav } from "@/components/nav/nav-config";
import { AppShell } from "@/components/layout/app-shell";
import { getSiteRounds } from "@/lib/competition";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requirePerm("admin:manage");
  const rounds = await getSiteRounds();

  return (
    <AppShell
      ctx={ctx}
      items={adminNav}
      rounds={rounds}
    >
      {children}
    </AppShell>
  );
}
