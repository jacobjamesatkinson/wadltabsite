"use client";

import { App, Button, Input, Modal, Select, Upload } from "antd";
import { UploadOutlined } from "@ant-design/icons";
import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createInstitution, updateInstitution } from "@/app/actions/institutions";
import { EditIconButton } from "@/components/row-actions";
import { unwrap } from "@/lib/action";
import { toLogoPng } from "@/lib/logo-image";

export function InstitutionForm({
  institution,
  iconTrigger = false,
}: {
  institution?: {
    id: string;
    name: string;
    shortName: string;
    status: string;
    logoUrl: string | null;
  };
  /** Open from a pencil icon, for table rows. */
  iconTrigger?: boolean;
} = {}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(institution?.name ?? "");
  const [shortName, setShortName] = useState(institution?.shortName ?? "");
  const [status, setStatus] = useState(institution?.status ?? "active");
  /** A new image, null to remove the current one, undefined for no change. */
  const [logo, setLogo] = useState<string | null>();
  const [loading, setLoading] = useState(false);
  const editing = Boolean(institution);
  const shownLogo = logo === undefined ? institution?.logoUrl : logo;

  const openForm = () => {
    setOpen(true);
    setLogo(undefined);
    if (institution) {
      setName(institution.name);
      setShortName(institution.shortName);
      setStatus(institution.status);
    }
  };

  return (
    <>
      {iconTrigger ? (
        <EditIconButton label={`Edit ${institution?.name ?? "institution"}`} onClick={openForm} />
      ) : (
        <Button
          size={editing ? "small" : "middle"}
          type={editing ? "default" : "primary"}
          onClick={openForm}
        >
          {editing ? "Edit" : "Add institution"}
        </Button>
      )}
      <Modal
        open={open}
        onCancel={() => setOpen(false)}
        title={editing ? "Edit institution" : "Add institution"}
        footer={null}
        destroyOnHidden
      >
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setLoading(true);
            try {
              if (institution) {
                unwrap(await updateInstitution(institution.id, { name, shortName, status, logo }));
                message.success("Institution updated");
              } else {
                unwrap(await createInstitution({ name, shortName, logo }));
                message.success("Institution created");
                setName("");
                setShortName("");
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
          <div className="space-y-2">
            <label htmlFor="name">Institution name</label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Perth Modern School"
              required
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="short">Short name</label>
            <Input
              id="short"
              value={shortName}
              onChange={(e) => setShortName(e.target.value)}
              placeholder="e.g. PMOD"
              required
            />
            <p className="text-xs text-muted-foreground">
              Used as the team prefix in draws (e.g. PMOD 1)
            </p>
          </div>
          <div className="space-y-2">
            <label htmlFor="institution-logo">Logo</label>
            <div className="flex flex-wrap items-center gap-3">
              {shownLogo ? (
                <Image
                  src={shownLogo}
                  alt="Logo preview"
                  width={56}
                  height={56}
                  unoptimized
                  className="size-14 object-contain"
                />
              ) : null}
              <Upload
                id="institution-logo"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                showUploadList={false}
                beforeUpload={(file) => {
                  toLogoPng(file).then(setLogo, (err: Error) => message.error(err.message));
                  return false;
                }}
              >
                <Button icon={<UploadOutlined />}>
                  {shownLogo ? "Replace logo" : "Upload logo"}
                </Button>
              </Upload>
              {shownLogo ? <Button onClick={() => setLogo(null)}>Remove</Button> : null}
            </div>
            <p className="text-xs text-muted-foreground">
              PNG, JPG, WebP or SVG. Shown beside this institution&apos;s teams on the draw
            </p>
          </div>
          {editing ? (
            <div className="space-y-2">
              <label htmlFor="institution-status">Status</label>
              <Select
                id="institution-status"
                className="w-full"
                value={status}
                onChange={setStatus}
                options={[
                  { value: "active", label: "Active" },
                  { value: "archived", label: "Archived" },
                ]}
              />
            </div>
          ) : null}
          <Button type="primary" htmlType="submit" disabled={loading}>
            {loading ? "Saving…" : editing ? "Save" : "Create"}
          </Button>
        </form>
      </Modal>
    </>
  );
}
