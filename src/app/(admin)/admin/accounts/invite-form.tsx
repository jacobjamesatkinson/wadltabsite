"use client";

import { App, Button, Card, Input, Select } from "antd";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createInvitation } from "@/app/actions/invitations";
import { unwrap } from "@/lib/action";
import { VenueSelect, type VenueOpt } from "./venue-select";

export function InviteForm({
  institutions,
  venues,
}: {
  institutions: Array<{ id: string; name: string; shortName: string }>;
  venues: VenueOpt[];
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"coordinator" | "adjudicator" | "head_adjudicator" | "admin">(
    "coordinator"
  );
  const [institutionId, setInstitutionId] = useState(institutions[0]?.id ?? "");
  const [venueId, setVenueId] = useState("");
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);

  return (
    <Card>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            const res = unwrap(
              await createInvitation({
                email,
                role,
                institutionId: role === "coordinator" ? institutionId : undefined,
                venueId: role === "head_adjudicator" ? venueId : undefined,
              })
            );
            setInviteUrl(res.inviteUrl);
            await navigator.clipboard.writeText(res.inviteUrl);
            message.success("Invitation created and link copied");
            router.refresh();
          } catch (err) {
            message.error(err instanceof Error ? err.message : "Failed");
          }
        }}
      >
        <h2 className="text-base font-semibold">Invite privileged user</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="invite-email">Email</label>
            <Input
              id="invite-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="invite-role">Role</label>
            <Select
              id="invite-role"
              className="w-full"
              value={role}
              onChange={setRole}
              options={[
                { value: "coordinator", label: "Coordinator" },
                { value: "adjudicator", label: "Adjudicator" },
                { value: "head_adjudicator", label: "Head adjudicator" },
                { value: "admin", label: "Admin" },
              ]}
            />
          </div>
          {role === "coordinator" ? (
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="invite-institution">Institution</label>
              <Select
                id="invite-institution"
                className="w-full"
                value={institutionId}
                onChange={setInstitutionId}
                showSearch={{ optionFilterProp: "label" }}
                options={institutions.map((i) => ({
                  value: i.id,
                  label: `${i.name} (${i.shortName})`,
                }))}
              />
            </div>
          ) : null}
          {role === "head_adjudicator" ? (
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="invite-venue">Venue</label>
              <VenueSelect
                id="invite-venue"
                venues={venues}
                value={venueId}
                onChange={setVenueId}
              />
            </div>
          ) : null}
        </div>
        <Button
          type="primary"
          htmlType="submit"
          disabled={role === "coordinator" && !institutionId}
        >
          Create invitation
        </Button>
        {inviteUrl ? (
          <p className="break-all font-mono text-xs text-muted-foreground">{inviteUrl}</p>
        ) : null}
      </form>
    </Card>
  );
}
