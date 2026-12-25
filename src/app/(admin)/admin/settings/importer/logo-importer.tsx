"use client";

import { App, Button, Select, Upload } from "antd";
import { InboxOutlined } from "@ant-design/icons";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { setInstitutionLogo } from "@/app/actions/institutions";
import { unwrap } from "@/lib/action";
import { toLogoPng } from "@/lib/logo-image";
import { matchLogoFile } from "@/lib/logo-match";

export type LogoInstitution = {
  id: string;
  name: string;
  shortName: string;
  /** Address of the current logo. */
  logo: string | null;
};

type LogoRow = {
  key: number;
  fileName: string;
  image: string;
  institutionId: string | null;
  saved: boolean;
  error: string | null;
};

/** Upload many institution logos at once, matched to institutions by file name. */
export function LogoImporter({ institutions }: { institutions: LogoInstitution[] }) {
  const { message } = App.useApp();
  const router = useRouter();
  const nextKey = useRef(0);
  const [rows, setRows] = useState<LogoRow[]>([]);
  const [saving, setSaving] = useState(false);

  const byId = new Map(institutions.map((i) => [i.id, i]));
  const options = institutions.map((i) => ({ value: i.id, label: `${i.name} (${i.shortName})` }));

  const update = (key: number, change: Partial<LogoRow>) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...change } : r)));

  async function addFile(file: File) {
    try {
      const image = await toLogoPng(file);
      setRows((prev) => [
        ...prev,
        {
          key: nextKey.current++,
          fileName: file.name,
          image,
          institutionId: matchLogoFile(file.name, institutions),
          saved: false,
          error: null,
        },
      ]);
    } catch (err) {
      message.error(`${file.name}: ${err instanceof Error ? err.message : "could not be read"}`);
    }
  }

  const waiting = rows.filter((r) => !r.saved);
  const chosen = waiting.map((r) => r.institutionId).filter((id) => id !== null);
  const repeated = new Set(chosen.filter((id, i) => chosen.indexOf(id) !== i));
  const ready = waiting.filter((r) => r.institutionId && !repeated.has(r.institutionId));
  const unmatched = waiting.filter((r) => !r.institutionId).length;

  async function save() {
    setSaving(true);
    let saved = 0;
    // One request each: together they could pass the request size limit.
    for (const row of ready) {
      try {
        unwrap(await setInstitutionLogo(row.institutionId!, row.image));
        update(row.key, { saved: true, error: null });
        saved++;
      } catch (err) {
        update(row.key, { error: err instanceof Error ? err.message : "Upload failed" });
      }
    }
    setSaving(false);
    if (saved > 0) message.success(`${saved} logo${saved === 1 ? "" : "s"} uploaded`);
    if (saved < ready.length) message.error("Some logos could not be uploaded");
    router.refresh();
  }

  function note(row: LogoRow) {
    if (row.saved) return <span className="text-success">Uploaded</span>;
    if (row.error) return <span className="text-destructive">{row.error}</span>;
    if (!row.institutionId) return <span className="text-warning">Choose an institution</span>;
    if (repeated.has(row.institutionId)) {
      return <span className="text-destructive">Another file is set to this institution</span>;
    }
    return (
      <span className="text-muted-foreground">
        {byId.get(row.institutionId)?.logo ? "Replaces the current logo" : "Ready"}
      </span>
    );
  }

  return (
    <div className="space-y-4">
      <Upload.Dragger
        multiple
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        showUploadList={false}
        disabled={saving}
        beforeUpload={(file) => {
          void addFile(file);
          return false;
        }}
      >
        <p className="text-2xl text-muted-foreground">
          <InboxOutlined />
        </p>
        <p className="font-medium">Drop logos here, or click to choose files</p>
        <p className="text-sm text-muted-foreground">
          PNG, JPG, WebP or SVG. Name each file after the institution&apos;s short or full name, such
          as PMOD.png, to match it automatically.
        </p>
      </Upload.Dragger>

      {rows.length > 0 ? (
        <>
          <ul className="space-y-1 rounded-lg bg-white p-2">
            {rows.map((row) => (
              <li key={row.key} className="flex flex-wrap items-center gap-3 px-2 py-2 text-sm">
                <Image
                  src={row.image}
                  alt=""
                  width={40}
                  height={40}
                  unoptimized
                  className="size-10 object-contain"
                />
                <span className="w-48 truncate" title={row.fileName}>
                  {row.fileName}
                </span>
                <Select
                  className="w-full sm:w-80"
                  aria-label={`Institution for ${row.fileName}`}
                  placeholder="Choose an institution"
                  showSearch={{ optionFilterProp: "label" }}
                  disabled={saving || row.saved}
                  value={row.institutionId}
                  onChange={(institutionId) => update(row.key, { institutionId, error: null })}
                  options={options}
                />
                <span className="min-w-0 flex-1">{note(row)}</span>
                {row.saved ? null : (
                  <Button
                    size="small"
                    disabled={saving}
                    aria-label={`Remove ${row.fileName}`}
                    onClick={() => setRows((prev) => prev.filter((r) => r.key !== row.key))}
                  >
                    Remove
                  </Button>
                )}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="primary" loading={saving} disabled={ready.length === 0} onClick={save}>
              Upload {ready.length} logo{ready.length === 1 ? "" : "s"}
            </Button>
            <Button disabled={saving} onClick={() => setRows([])}>
              Clear list
            </Button>
            {unmatched > 0 ? (
              <span className="text-sm text-muted-foreground">
                {unmatched} file{unmatched === 1 ? "" : "s"} without an institution will be left out
              </span>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  );
}
