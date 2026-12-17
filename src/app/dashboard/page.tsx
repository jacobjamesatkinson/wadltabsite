import { redirect } from "next/navigation";
import { getAuthContext, homePathFor } from "@/lib/auth/session";

/** Post-login landing: redirects to the home of the user's primary role. */
export default async function DashboardRedirectPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  redirect(homePathFor(ctx) ?? "/login");
}
