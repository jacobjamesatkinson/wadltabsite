export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { redirect } from "next/navigation";
import { getAuthContext, homePathFor } from "@/lib/auth/session";
import { db } from "@/db";
import { hashToken } from "@/lib/tokens";
import { SiteTopBar } from "@/components/site-top-bar";
import { AcceptInviteForm } from "./accept-invite-form";
import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string | string[]; error?: string | string[] }>;
}) {
  const { invite, error } = await searchParams;
  if (typeof invite === "string") {
    const invitation = await db.query.invitations.findFirst({
      where: (t, { and, eq, gt, isNull }) =>
        and(
          eq(t.tokenHash, hashToken(invite)),
          isNull(t.acceptedAt),
          gt(t.expiresAt, new Date())
        ),
    });
    if (invitation) {
      return (
        <>
          <SiteTopBar />
          <AcceptInviteForm token={invite} email={invitation.email} />
        </>
      );
    }
  }

  const ctx = await getAuthContext();
  if (ctx?.status === "active") {
    const dest = homePathFor(ctx);
    if (dest) redirect(dest);
  }
  return (
    <>
    <SiteTopBar />
    <LoginForm
      notice={
        invite
          ? "This invitation has expired or was already used. Ask an admin for a new one."
          : error
            ? "Google sign-in did not work. Use the Google account with the same email as your account here, or ask an admin."
            : undefined
      }
    />
    </>
  );
}
