"use client";

import { App, Button, Input, Modal, Select } from "antd";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { assignCoordinatorInstitution, createAccount } from "@/app/actions/accounts";
import { unwrap } from "@/lib/action";

type UserOpt = { id: string; name: string; email: string };

export function InstitutionCoordinatorForm({
  institutionId,
  availableUsers,
}: {
  institutionId: string;
  availableUsers: UserOpt[];
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"assign" | "create">("assign");
  const [userId, setUserId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  function reset() {
    setMode(availableUsers.length > 0 ? "assign" : "create");
    setUserId("");
    setName("");
    setEmail("");
    setPassword("");
  }

  return (
    <>
      <Button
        type="primary"
        size="small"
        onClick={() => {
          setOpen(true);
          reset();
        }}
      >
        Add coordinator
      </Button>
      <Modal
        open={open}
        onCancel={() => setOpen(false)}
        title="Add coordinator"
        footer={null}
        destroyOnHidden
      >
        <div className="flex gap-2">
          <Button
            size="small"
            type={mode === "assign" ? "primary" : "default"}
            disabled={availableUsers.length === 0}
            onClick={() => setMode("assign")}
          >
            Existing account
          </Button>
          <Button
            size="small"
            type={mode === "create" ? "primary" : "default"}
            onClick={() => setMode("create")}
          >
            New account
          </Button>
        </div>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setLoading(true);
            try {
              if (mode === "assign") {
                if (!userId) throw new Error("Select a user");
                unwrap(await assignCoordinatorInstitution(userId, institutionId));
                message.success("Coordinator assigned");
              } else {
                unwrap(
                  await createAccount({
                    name,
                    email,
                    password,
                    role: "coordinator",
                    institutionIds: [institutionId],
                  })
                );
                message.success("Coordinator account created");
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
          {mode === "assign" ? (
            <div className="space-y-1">
              <label htmlFor="coordinator-account">Account</label>
              <Select
                id="coordinator-account"
                className="w-full"
                value={userId}
                onChange={setUserId}
                showSearch={{ optionFilterProp: "label" }}
                options={[
                  { value: "", label: "Select user…" },
                  ...availableUsers.map((u) => ({ value: u.id, label: `${u.name} (${u.email})` })),
                ]}
              />
            </div>
          ) : (
            <>
              <div className="space-y-1">
                <label htmlFor="coordinator-name">Name</label>
                <Input
                  id="coordinator-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="coordinator-email">Email</label>
                <Input
                  id="coordinator-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="coordinator-password">Password</label>
                <Input
                  id="coordinator-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </div>
            </>
          )}
          <Button
            type="primary"
            htmlType="submit"
            disabled={loading || (mode === "assign" && (!userId || availableUsers.length === 0))}
          >
            {loading ? "Saving…" : mode === "assign" ? "Assign" : "Create"}
          </Button>
        </form>
      </Modal>
    </>
  );
}
