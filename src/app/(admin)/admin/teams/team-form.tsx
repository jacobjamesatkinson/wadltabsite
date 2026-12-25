"use client";

import { EditOutlined } from "@ant-design/icons";
import { App, Button, Input, Modal, Select } from "antd";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createTeam, updateTeam } from "@/app/actions/teams";
import { EditIconButton } from "@/components/row-actions";
import { unwrap } from "@/lib/action";
import { formatTeamDisplayName } from "@/lib/teams/display-name";
import { formatTimeslotTime } from "@/lib/timeslots/format";

export type TeamFormProps = {
  competitionId: string;
  institutions: Array<{ id: string; name: string; shortName: string }>;
  divisions: Array<{ id: string; name: string }>;
  venues: Array<{ id: string; name: string }>;
  timeslots: Array<{ id: string; startsAt: string }>;
  /** Pre-select institution when creating (ignored when editing). */
  defaultInstitutionId?: string;
  /** Hide the institution picker and keep the selected institution fixed. */
  lockInstitution?: boolean;
  triggerSize?: "middle" | "small";
  /** Open from a pencil icon, for table rows. */
  iconTrigger?: boolean;
  team?: {
    id: string;
    competitionId: string;
    institutionId: string | null;
    divisionId: string | null;
    venueId: string | null;
    timeslotId: string | null;
    name: string;
    identifier: string;
    status: string;
  };
};

export function TeamForm({
  competitionId,
  institutions,
  divisions,
  venues,
  timeslots,
  defaultInstitutionId,
  lockInstitution = false,
  triggerSize,
  iconTrigger = false,
  team,
}: TeamFormProps) {
  const { message } = App.useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  // A long table has one form per row, so the dialog is only built once it is needed.
  const [opened, setOpened] = useState(false);
  const initialInstitutionId = team?.institutionId ?? defaultInstitutionId ?? "";
  const [institutionId, setInstitutionId] = useState(initialInstitutionId);
  const [divisionId, setDivisionId] = useState(team?.divisionId ?? "");
  const [venueId, setVenueId] = useState(team?.venueId ?? "");
  const [timeslotId, setTimeslotId] = useState(team?.timeslotId ?? "");
  const [name, setName] = useState(team?.name ?? "");
  const [identifier, setIdentifier] = useState(team?.identifier ?? "");
  const [status, setStatus] = useState(team?.status ?? "active");
  const [loading, setLoading] = useState(false);
  const editing = Boolean(team);
  const buttonSize = triggerSize ?? (editing ? "small" : "middle");

  const selectedInstitution = institutions.find((i) => i.id === institutionId);
  const bound = Boolean(institutionId);
  const preview = formatTeamDisplayName(
    { name: name || "?", institutionId: institutionId || null },
    selectedInstitution
  );
  const lockedDivisionName = divisions.find((d) => d.id === divisionId)?.name ?? "—";

  const openForm = () => {
    setOpened(true);
    setOpen(true);
    setInstitutionId(initialInstitutionId);
    setDivisionId(team?.divisionId ?? "");
    setVenueId(team?.venueId ?? "");
    setTimeslotId(team?.timeslotId ?? "");
    setName(team?.name ?? "");
    setIdentifier(team?.identifier ?? "");
    setStatus(team?.status ?? "active");
  };

  return (
    <>
      {iconTrigger ? (
        <EditIconButton label={`Edit ${preview}`} onClick={openForm} />
      ) : (
        <Button
          size={buttonSize}
          type={editing ? "default" : "primary"}
          icon={editing ? <EditOutlined /> : undefined}
          className={editing ? "h-[26px]! min-w-[106px] gap-1!" : undefined}
          onClick={openForm}
        >
          {editing ? "Edit Team" : "Add team"}
        </Button>
      )}
      {opened ? (
        <Modal
          open={open}
          onCancel={() => setOpen(false)}
          title={editing ? "Edit team" : "Add team"}
          footer={null}
          destroyOnHidden
        >
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              setLoading(true);
              try {
                const payload = {
                  competitionId,
                  institutionId: institutionId || null,
                  divisionId: divisionId || null,
                  venueId: venueId || null,
                  timeslotId: timeslotId || null,
                  name,
                  identifier: bound ? undefined : identifier,
                  status: editing ? status : undefined,
                };
                if (team) {
                  unwrap(await updateTeam(team.id, payload));
                  message.success("Team updated");
                } else {
                  unwrap(await createTeam(payload));
                  message.success("Team created");
                }
                setOpen(false);
                router.refresh();
              } catch (err) {
                message.error(err instanceof Error ? err.message : "Failed");
              } finally {
                setLoading(false);
              }
            }}
          >
            <div className="space-y-1">
              <label htmlFor="team-institution">Institution</label>
              {lockInstitution ? (
                <Input
                  id="team-institution"
                  value={
                    selectedInstitution
                      ? `${selectedInstitution.name} (${selectedInstitution.shortName})`
                      : "—"
                  }
                  disabled
                  readOnly
                />
              ) : (
                <Select
                  id="team-institution"
                  className="w-full"
                  value={institutionId}
                  onChange={setInstitutionId}
                  showSearch={{ optionFilterProp: "label" }}
                  options={[
                    { value: "", label: "None (independent team)" },
                    ...institutions.map((i) => ({
                      value: i.id,
                      label: `${i.name} (${i.shortName})`,
                    })),
                  ]}
                />
              )}
            </div>
            <div className="space-y-1">
              <label htmlFor="team-division">Division</label>
              {editing ? (
                <>
                  <Input id="team-division" value={lockedDivisionName} disabled readOnly />
                  <p className="text-xs text-muted-foreground">
                    Division is set at creation and cannot change
                  </p>
                </>
              ) : (
                <Select
                  id="team-division"
                  className="w-full"
                  value={divisionId}
                  onChange={setDivisionId}
                  options={[
                    { value: "", label: "Select division…" },
                    ...divisions.map((d) => ({ value: d.id, label: d.name })),
                  ]}
                />
              )}
            </div>
            <div className="space-y-1">
              <label htmlFor="team-venue">Venue</label>
              <Select
                id="team-venue"
                className="w-full"
                value={venueId}
                onChange={setVenueId}
                showSearch={{ optionFilterProp: "label" }}
                options={[
                  { value: "", label: "Unassigned" },
                  ...venues.map((v) => ({ value: v.id, label: v.name })),
                ]}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="team-timeslot">Timeslot</label>
              <Select
                id="team-timeslot"
                className="w-full"
                value={timeslotId}
                onChange={setTimeslotId}
                options={[
                  { value: "", label: "Unassigned" },
                  ...timeslots.map((t) => ({ value: t.id, label: formatTimeslotTime(t.startsAt) })),
                ]}
              />
            </div>
            {bound ? (
              <div className="space-y-1">
                <label htmlFor="team-number">Team number</label>
                <Input
                  id="team-number"
                  value={name}
                  onChange={(e) => setName(e.target.value.replace(/[^\d]/g, ""))}
                  inputMode="numeric"
                  placeholder="1"
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Shown as <span className="font-medium text-foreground">{preview}</span> in draws
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-1">
                  <label htmlFor="team-name">Name</label>
                  <Input
                    id="team-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="team-identifier">Identifier</label>
                  <Input
                    id="team-identifier"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    required
                  />
                </div>
              </>
            )}
            {editing ? (
              <div className="space-y-1">
                <label htmlFor="team-status">Status</label>
                <Select
                  id="team-status"
                  className="w-full"
                  value={status}
                  onChange={setStatus}
                  options={[
                    { value: "active", label: "Active" },
                    { value: "withdrawn", label: "Withdrawn" },
                  ]}
                />
              </div>
            ) : null}
            <Button type="primary" htmlType="submit" disabled={loading || (!editing && !divisionId)}>
              {loading ? "Saving…" : editing ? "Save" : "Create"}
            </Button>
          </form>
        </Modal>
      ) : null}
    </>
  );
}
