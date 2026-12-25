import { db } from "@/db";
import { deleteInvitation } from "@/app/actions/accounts";
import { DeleteButton } from "@/components/delete-button";
import { PageHeader } from "@/components/page-header";
import { googleEnabled } from "@/lib/auth/server";
import type { AppRole } from "@/lib/permissions/types";
import { CreateAccountForm } from "./account-forms";
import { AccountsTable } from "./accounts-table";
import { InviteForm } from "./invite-form";

export default async function AccountsPage() {
  const [users, roles, invites, institutions, venueRows] = await Promise.all([
    db.query.user.findMany(),
    db.query.userRoles.findMany(),
    db.query.invitations.findMany(),
    db.query.institutions.findMany(),
    db.query.venues.findMany(),
  ]);
  const venueOpts = venueRows
    .map((v) => ({ id: v.id, name: v.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const venueName = new Map(venueOpts.map((v) => [v.id, v.name]));

  const rolesByUser = new Map<string, typeof roles>();
  for (const r of roles) {
    const list = rolesByUser.get(r.userId) ?? [];
    list.push(r);
    rolesByUser.set(r.userId, list);
  }

  const institutionOpts = institutions.map((i) => ({
    id: i.id,
    name: i.name,
    shortName: i.shortName,
  }));
  const institutionName = new Map(institutions.map((i) => [i.id, i.shortName]));

  const rows = users.map((u) => {
    const userRoles = rolesByUser.get(u.id) ?? [];
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      status: u.status,
      loginMethod: u.loginMethod,
      rolesLabel:
        userRoles.length === 0
          ? "none"
          : userRoles
              .map(
                (r) =>
                  `${r.role}${
                    r.institutionId
                      ? `:${institutionName.get(r.institutionId) ?? "?"}`
                      : ""
                  }${r.venueId ? `:${venueName.get(r.venueId) ?? "?"}` : ""}`
              )
              .join(", "),
      roles: userRoles.map((r) => ({
        id: r.id,
        role: r.role as AppRole,
        institutionId: r.institutionId,
        venueId: r.venueId,
      })),
    };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Accounts and permissions"
        description="Create users, assign coordinators to institutions, and choose how each person signs in."
        actions={
          <CreateAccountForm
            institutions={institutionOpts}
            venues={venueOpts}
            googleEnabled={googleEnabled}
          />
        }
      />
      <InviteForm institutions={institutionOpts} venues={venueOpts} />
      <section className="space-y-2">
        <h2 className="text-base font-semibold">
          Pending invitations ({invites.filter((i) => !i.acceptedAt).length})
        </h2>
        <ul className="space-y-1 text-sm text-muted-foreground">
          {invites
            .filter((i) => !i.acceptedAt)
            .map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-2">
                <span>
                  {i.email}, {i.role.replaceAll("_", " ")}
                  {i.institutionId
                    ? `, ${institutionName.get(i.institutionId) ?? i.institutionId}`
                    : ""}
                  {i.role === "head_adjudicator"
                    ? `, ${i.venueId ? venueName.get(i.venueId) ?? "Deleted venue" : "All venues"}`
                    : ""}{" "}
                  (expires {i.expiresAt.toISOString().slice(0, 10)})
                </span>
                <DeleteButton
                  label="Revoke"
                  confirmTitle="Revoke invitation?"
                  onDelete={deleteInvitation.bind(null, i.id)}
                />
              </li>
            ))}
        </ul>
      </section>
      <AccountsTable
        rows={rows}
        institutions={institutionOpts}
        venues={venueOpts}
        googleEnabled={googleEnabled}
      />
    </div>
  );
}
