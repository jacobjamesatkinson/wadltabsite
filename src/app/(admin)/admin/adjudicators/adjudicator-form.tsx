"use client";

import { App, Button, Checkbox, Input, Modal } from "antd";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createAdjudicator, updateAdjudicatorProfile } from "@/app/actions/adjudicators";
import { EditIconButton } from "@/components/row-actions";
import { unwrap } from "@/lib/action";

export function AdjudicatorCreateForm() {
  const { message } = App.useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [qualifications, setQualifications] = useState("");
  const [loading, setLoading] = useState(false);

  return (
    <>
      <Button type="primary" onClick={() => setOpen(true)}>
        Add adjudicator
      </Button>
      <Modal
        open={open}
        onCancel={() => setOpen(false)}
        title="Add adjudicator"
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
                await createAdjudicator({
                  name,
                  email,
                  password: password || undefined,
                  qualifications: qualifications || undefined,
                })
              );
              message.success("Adjudicator created");
              setOpen(false);
              setName("");
              setEmail("");
              setPassword("");
              setQualifications("");
              router.refresh();
            } catch (err) {
              message.error(err instanceof Error ? err.message : "Failed");
            } finally {
              setLoading(false);
            }
          }}
        >
          <div className="space-y-1">
            <label htmlFor="adjudicator-name">Name</label>
            <Input
              id="adjudicator-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="adjudicator-email">Email</label>
            <Input
              id="adjudicator-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="adjudicator-password-optional">Password (optional)</label>
            <Input
              id="adjudicator-password-optional"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="adjudicator-qualifications">Qualifications</label>
            <Input
              id="adjudicator-qualifications"
              value={qualifications}
              onChange={(e) => setQualifications(e.target.value)}
            />
          </div>
          <Button type="primary" htmlType="submit" disabled={loading}>
            {loading ? "Saving…" : "Create"}
          </Button>
        </form>
      </Modal>
    </>
  );
}

export function AdjudicatorEditForm({
  profile,
}: {
  profile: {
    id: string;
    name: string;
    qualifications: string | null;
    notes: string | null;
    active: boolean;
  };
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(profile.name);
  const [qualifications, setQualifications] = useState(profile.qualifications ?? "");
  const [notes, setNotes] = useState(profile.notes ?? "");
  const [active, setActive] = useState(profile.active);
  const [loading, setLoading] = useState(false);

  return (
    <>
      <EditIconButton
        label={`Edit ${profile.name}`}
        onClick={() => {
          setOpen(true);

          setName(profile.name);
          setQualifications(profile.qualifications ?? "");
          setNotes(profile.notes ?? "");
          setActive(profile.active);
        }}
      />
      <Modal
        open={open}
        onCancel={() => setOpen(false)}
        title="Edit adjudicator"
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
                await updateAdjudicatorProfile(profile.id, {
                  name,
                  qualifications,
                  notes,
                  active,
                })
              );
              message.success("Adjudicator updated");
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
            <label htmlFor="adjudicator-name-2">Name</label>
            <Input
              id="adjudicator-name-2"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="adjudicator-qualifications-2">Qualifications</label>
            <Input
              id="adjudicator-qualifications-2"
              value={qualifications}
              onChange={(e) => setQualifications(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="adjudicator-notes">Notes</label>
            <Input
              id="adjudicator-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <Checkbox checked={active} onChange={(e) => setActive(e.target.checked)}>
            Active
          </Checkbox>
          <Button type="primary" htmlType="submit" disabled={loading}>
            {loading ? "Saving…" : "Save"}
          </Button>
        </form>
      </Modal>
    </>
  );
}
