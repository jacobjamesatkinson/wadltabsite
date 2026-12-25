"use client";

import { UploadOutlined } from "@ant-design/icons";
import { App, Button, Upload } from "antd";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { setAdjudicatorPhoto } from "@/app/actions/adjudicators";
import { PersonAvatar } from "@/components/person-avatar";
import { unwrap } from "@/lib/action";
import { toLogoPng } from "@/lib/logo-image";

/** Shows an adjudicator's photo with buttons to change it. Saves straight away unless `onPick` is given. */
export function PhotoField({
  adjudicatorId,
  name,
  photoUrl,
  onPick,
}: {
  adjudicatorId: string;
  name: string;
  photoUrl: string | null;
  /** Takes the new photo, for a form that saves it with everything else. */
  onPick?: (photo: string | null) => void;
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  /** Undefined until changed here. */
  const [changed, setChanged] = useState<string | null>();
  const shown = changed === undefined ? photoUrl : changed;

  const save = async (load: () => Promise<string | null>) => {
    setSaving(true);
    try {
      const photo = await load();
      if (onPick) {
        setChanged(photo);
        onPick(photo);
        return;
      }
      unwrap(await setAdjudicatorPhoto(adjudicatorId, photo));
      setChanged(photo);
      message.success(photo ? "Photo saved" : "Photo removed");
      router.refresh();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not save the photo");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex items-center gap-3">
      <PersonAvatar name={name} photoUrl={shown} size={56} />
      <Upload
        accept="image/*"
        showUploadList={false}
        beforeUpload={(file) => {
          void save(() => toLogoPng(file));
          return false;
        }}
      >
        <Button icon={<UploadOutlined />} loading={saving}>
          {shown ? "Change photo" : "Upload photo"}
        </Button>
      </Upload>
      {shown ? (
        <Button disabled={saving} onClick={() => save(async () => null)}>
          Remove
        </Button>
      ) : null}
    </div>
  );
}
