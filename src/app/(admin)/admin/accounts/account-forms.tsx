"use client";

import { App, Button, Checkbox, Input, Modal, Select } from "antd";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  addUserRole,
  assignCoordinatorInstitution,
  createAccount,
  removeCoordinatorInstitution,
  removeUserRole,
  setUserPassword,
  updateUserProfile,
  updateUserStatus,
} from "@/app/actions/accounts";
import { VenueSelect, type VenueOpt } from "./venue-select";
import { EditIconButton } from "@/components/row-actions";
import { unwrap } from "@/lib/action";
import { LOGIN_METHOD_LABELS, LOGIN_METHODS, type LoginMethod } from "@/lib/auth/login-method";
import type { AppRole } from "@/lib/permissions/types";

type InstitutionOpt = { id: string; name: string; shortName: string };
type RoleRow = {
  id: string;
  role: AppRole;
  institutionId: string | null;
  venueId: string | null;
};

function LoginMethodField({
  id,
  value,
  onChange,
  googleEnabled,
}: {
  id: string;
  value: LoginMethod;
  onChange: (method: LoginMethod) => void;
  googleEnabled: boolean;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={id}>Login method</label>
      <Select
        id={id}
        className="w-full"
        value={value}
        onChange={onChange}
        options={LOGIN_METHODS.map((method) => ({
          value: method,
          label: LOGIN_METHOD_LABELS[method],
          disabled: method === "google" && !googleEnabled,
        }))}
      />
      <p className="text-xs text-muted-foreground">
        {!googleEnabled
          ? "Google sign-in is not set up on this server, so accounts use a password."
          : value === "google"
            ? "Signs in with the Google account that has this email."
            : "Signs in with a password."}
      </p>
    </div>
  );
}

export function CreateAccountForm({
  institutions,
  venues,
  googleEnabled,
}: {
  institutions: InstitutionOpt[];
  venues: VenueOpt[];
  googleEnabled: boolean;
}) {
  const { message } = App.useApp();
  const [venueId, setVenueId] = useState("");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [loginMethod, setLoginMethod] = useState<LoginMethod>("manual");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<AppRole>("coordinator");
  const [institutionIds, setInstitutionIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  function toggleInstitution(id: string) {
    setInstitutionIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  return (
    <>
      <Button type="primary" onClick={() => setOpen(true)}>
        Create account
      </Button>
      <Modal
        open={open}
        onCancel={() => setOpen(false)}
        title="Create account"
        footer={null}
        destroyOnHidden
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setLoading(true);
            try {
              unwrap(
                await createAccount({
                  name,
                  email,
                  loginMethod,
                  password: loginMethod === "manual" ? password : undefined,
                  role,
                  institutionIds: role === "coordinator" ? institutionIds : [],
                  venueId: role === "head_adjudicator" ? venueId : null,
                })
              );
              message.success("Account created");
              setOpen(false);
              setName("");
              setEmail("");
              setLoginMethod("manual");
              setPassword("");
              setInstitutionIds([]);
              router.refresh();
            } catch (err) {
              message.error(err instanceof Error ? err.message : "Failed");
            } finally {
              setLoading(false);
            }
          }}
        >
          <div className="space-y-1">
            <label htmlFor="account-name">Name</label>
            <Input
              id="account-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="account-email">Email</label>
            <Input
              id="account-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <LoginMethodField
            id="account-login-method"
            value={loginMethod}
            onChange={setLoginMethod}
            googleEnabled={googleEnabled}
          />
          {loginMethod === "manual" ? (
            <div className="space-y-1">
              <label htmlFor="account-password">Password</label>
              <Input
                id="account-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                required
              />
            </div>
          ) : null}
          <div className="space-y-1">
            <label htmlFor="account-role">Role</label>
            <Select
              id="account-role"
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
            <div className="space-y-2">
              <p className="text-sm font-medium">Institutions</p>
              <div className="flex max-h-40 flex-col gap-1 overflow-y-auto rounded bg-muted p-2">
                {institutions.map((inst) => (
                  <Checkbox
                    key={inst.id}
                    checked={institutionIds.includes(inst.id)}
                    onChange={() => toggleInstitution(inst.id)}
                  >
                    {inst.name} ({inst.shortName})
                  </Checkbox>
                ))}
              </div>
            </div>
          ) : null}
          {role === "head_adjudicator" ? (
            <div className="space-y-1">
              <label htmlFor="account-venue">Venue</label>
              <VenueSelect
                id="account-venue"
                venues={venues}
                value={venueId}
                onChange={setVenueId}
              />
            </div>
          ) : null}
          <Button type="primary" htmlType="submit" disabled={loading}>
            {loading ? "Creating…" : "Create"}
          </Button>
        </form>
      </Modal>
    </>
  );
}

export function ManageAccountButton({
  accountUser,
  roles,
  institutions,
  venues,
  googleEnabled,
}: {
  accountUser: {
    id: string;
    name: string;
    email: string;
    status: string;
    loginMethod: LoginMethod;
  };
  googleEnabled: boolean;
  roles: RoleRow[];
  institutions: InstitutionOpt[];
  venues: VenueOpt[];
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(accountUser.name);
  const [email, setEmail] = useState(accountUser.email);
  const [loginMethod, setLoginMethod] = useState(accountUser.loginMethod);
  const [password, setPassword] = useState("");
  const [assignInstitutionId, setAssignInstitutionId] = useState(institutions[0]?.id ?? "");
  const [addVenueId, setAddVenueId] = useState("");
  const [addRole, setAddRole] = useState<AppRole>("adjudicator");
  const [loading, setLoading] = useState(false);

  const assignedInstitutionIds = useMemo(
    () =>
      new Set(
        roles
          .filter((r) => r.role === "coordinator" && r.institutionId)
          .map((r) => r.institutionId as string)
      ),
    [roles]
  );

  const unassignedInstitutions = institutions.filter((i) => !assignedInstitutionIds.has(i.id));

  // The stored choice may have been assigned since.
  const selectedInstitutionId = unassignedInstitutions.some((i) => i.id === assignInstitutionId)
    ? assignInstitutionId
    : (unassignedInstitutions[0]?.id ?? "");

  const institutionName = (id: string | null) =>
    institutions.find((i) => i.id === id)?.shortName ?? id ?? "—";

  return (
    <>
      <EditIconButton
        label={`Manage ${accountUser.name}`}
        onClick={() => {
          setOpen(true);

          setName(accountUser.name);
          setEmail(accountUser.email);
          setLoginMethod(accountUser.loginMethod);
          setPassword("");
        }}
      />
      <Modal
        open={open}
        onCancel={() => setOpen(false)}
        title={`Manage ${accountUser.name}`}
        footer={null}
        destroyOnHidden
      >
        <div className="space-y-5">
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              setLoading(true);
              try {
                unwrap(await updateUserProfile(accountUser.id, { name, email, loginMethod }));
                message.success("Profile updated");
                router.refresh();
              } catch (err) {
                message.error(err instanceof Error ? err.message : "Failed");
              } finally {
                setLoading(false);
              }
            }}
          >
            <div className="space-y-1">
              <label htmlFor="account-name-2">Name</label>
              <Input
                id="account-name-2"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="account-email-2">Email</label>
              <Input
                id="account-email-2"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <LoginMethodField
              id="account-login-method-2"
              value={loginMethod}
              onChange={setLoginMethod}
              googleEnabled={googleEnabled}
            />
            <Button type="primary" htmlType="submit" size="small" disabled={loading}>
              Save profile
            </Button>
          </form>

          <form
            className="space-y-3 pt-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setLoading(true);
              try {
                unwrap(await setUserPassword(accountUser.id, password));
                message.success("Password updated");
                setPassword("");
                router.refresh();
              } catch (err) {
                message.error(err instanceof Error ? err.message : "Failed");
              } finally {
                setLoading(false);
              }
            }}
          >
            <div className="space-y-1">
              <label htmlFor="account-set-password">Set password</label>
              <Input
                id="account-set-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                required
              />
            </div>
            <Button htmlType="submit" size="small" disabled={loading}>
              Update password
            </Button>
          </form>

          <div className="space-y-2 pt-4">
            <p className="text-sm font-medium">Status</p>
            <div className="flex gap-2">
              <Button
                size="small"
                type={accountUser.status === "active" ? "primary" : "default"}
                onClick={async () => {
                  try {
                    unwrap(await updateUserStatus(accountUser.id, "active"));
                    message.success("Account enabled");
                    router.refresh();
                  } catch (err) {
                    message.error(err instanceof Error ? err.message : "Failed");
                  }
                }}
              >
                Active
              </Button>
              <Button
                size="small"
                color="default"
                variant={accountUser.status === "disabled" ? "solid" : "outlined"}
                onClick={async () => {
                  try {
                    unwrap(await updateUserStatus(accountUser.id, "disabled"));
                    message.success("Account disabled");
                    router.refresh();
                  } catch (err) {
                    message.error(err instanceof Error ? err.message : "Failed");
                  }
                }}
              >
                Disabled
              </Button>
            </div>
          </div>

          <div className="space-y-2 pt-4">
            <p className="text-sm font-medium">Roles</p>
            <ul className="space-y-1 text-sm">
              {roles.length === 0 ? (
                <li className="text-muted-foreground">No roles</li>
              ) : (
                roles.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2">
                    <span>
                      {r.role.replaceAll("_", " ")}
                      {r.role === "coordinator" ? `, ${institutionName(r.institutionId)}` : ""}
                      {r.role === "head_adjudicator"
                        ? `, ${
                            r.venueId
                              ? (venues.find((v) => v.id === r.venueId)?.name ?? "Deleted venue")
                              : "All venues"
                          }`
                        : ""}
                    </span>
                    <Button
                      size="small"
                      onClick={async () => {
                        try {
                          unwrap(await removeUserRole(r.id));
                          message.success("Role removed");
                          router.refresh();
                        } catch (err) {
                          message.error(err instanceof Error ? err.message : "Failed");
                        }
                      }}
                    >
                      Remove
                    </Button>
                  </li>
                ))
              )}
            </ul>
            <div className="flex gap-2">
              <Select
                aria-label="Role to add"
                className="min-w-0 flex-1"
                value={addRole}
                onChange={setAddRole}
                options={[
                  { value: "adjudicator", label: "Adjudicator" },
                  { value: "head_adjudicator", label: "Head adjudicator" },
                  { value: "admin", label: "Admin" },
                  { value: "coordinator", label: "Coordinator" },
                ]}
              />
              {addRole === "head_adjudicator" ? (
                <VenueSelect venues={venues} value={addVenueId} onChange={setAddVenueId} />
              ) : null}
              <Button
                size="small"
                onClick={async () => {
                  try {
                    if (addRole === "coordinator") {
                      if (!selectedInstitutionId) {
                        message.error("Pick an institution");
                        return;
                      }
                      unwrap(
                        await assignCoordinatorInstitution(accountUser.id, selectedInstitutionId)
                      );
                    } else {
                      unwrap(
                        await addUserRole(
                          accountUser.id,
                          addRole,
                          undefined,
                          addRole === "head_adjudicator" ? addVenueId : undefined
                        )
                      );
                    }
                    message.success("Role added");
                    router.refresh();
                  } catch (err) {
                    message.error(err instanceof Error ? err.message : "Failed");
                  }
                }}
              >
                Add
              </Button>
            </div>
          </div>

          <div className="space-y-2 pt-4">
            <p className="text-sm font-medium">Coordinator institutions</p>
            <ul className="space-y-1 text-sm">
              {[...assignedInstitutionIds].map((id) => (
                <li key={id} className="flex items-center justify-between gap-2">
                  <span>{institutionName(id)}</span>
                  <Button
                    size="small"
                    onClick={async () => {
                      try {
                        unwrap(await removeCoordinatorInstitution(accountUser.id, id));
                        message.success("Institution unassigned");
                        router.refresh();
                      } catch (err) {
                        message.error(err instanceof Error ? err.message : "Failed");
                      }
                    }}
                  >
                    Remove
                  </Button>
                </li>
              ))}
              {assignedInstitutionIds.size === 0 ? (
                <li className="text-muted-foreground">None assigned</li>
              ) : null}
            </ul>
            {unassignedInstitutions.length > 0 ? (
              <div className="flex gap-2">
                <Select
                  aria-label="Institution to assign"
                  className="min-w-0 flex-1"
                  value={selectedInstitutionId}
                  onChange={setAssignInstitutionId}
                  showSearch={{ optionFilterProp: "label" }}
                  options={unassignedInstitutions.map((i) => ({ value: i.id, label: i.name }))}
                />
                <Button
                  size="small"
                  onClick={async () => {
                    try {
                      unwrap(
                        await assignCoordinatorInstitution(accountUser.id, selectedInstitutionId)
                      );
                      message.success("Institution assigned");
                      router.refresh();
                    } catch (err) {
                      message.error(err instanceof Error ? err.message : "Failed");
                    }
                  }}
                >
                  Assign
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      </Modal>
    </>
  );
}
