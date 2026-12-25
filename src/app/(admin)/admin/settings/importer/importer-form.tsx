"use client";

import { Alert, App, Button, Card, Input, Select } from "antd";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { importCsvPaste, type ImportResult } from "@/app/actions/import";
import { unwrap } from "@/lib/action";
import { IMPORT_SPECS, parseCsv, type ImportKind } from "@/lib/csv/parse";
import { LogoImporter, type LogoInstitution } from "./logo-importer";

const KINDS = Object.keys(IMPORT_SPECS) as ImportKind[];

export function ImporterForm({ institutions }: { institutions: LogoInstitution[] }) {
  const [kind, setKind] = useState<ImportKind | "logos">("institutions");
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <label htmlFor="import-kind" className="block">
          Import type
        </label>
        <Select
          id="import-kind"
          className="w-full max-w-md"
          value={kind}
          onChange={setKind}
          options={[
            ...KINDS.map((k) => ({ value: k, label: IMPORT_SPECS[k].label })),
            { value: "logos" as const, label: "Institution logos" },
          ]}
        />
      </div>
      {kind === "logos" ? (
        <LogoImporter institutions={institutions} />
      ) : (
        <CsvImporter key={kind} kind={kind} />
      )}
    </div>
  );
}

function CsvImporter({ kind }: { kind: ImportKind }) {
  const { message } = App.useApp();
  const router = useRouter();
  const [csv, setCsv] = useState<string>(IMPORT_SPECS[kind].example);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ImportResult | null>(null);

  const spec = IMPORT_SPECS[kind];

  const preview = useMemo(() => {
    try {
      if (!csv.trim()) return null;
      const table = parseCsv(csv);
      return {
        ok: true as const,
        rows: table.rows.length,
        headers: table.headers,
      };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : "Invalid CSV",
      };
    }
  }, [csv]);

  return (
    <div className="space-y-6">
      <Alert type="info" title="Expected columns" description={spec.columns} />

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="import-csv">Paste CSV</label>
          <Button
            size="small"
            onClick={() => {
              setCsv(spec.example);
              setResult(null);
            }}
          >
            Load example
          </Button>
        </div>
        <Input.TextArea
          id="import-csv"
          value={csv}
          onChange={(e) => {
            setCsv(e.target.value);
            setResult(null);
          }}
          rows={10}
          className="font-mono text-xs"
          spellCheck={false}
          placeholder="Paste CSV with a header row…"
        />
        {preview?.ok ? (
          <p className="text-xs text-muted-foreground">
            {preview.rows} data row{preview.rows === 1 ? "" : "s"}. Headers:{" "}
            {preview.headers.join(", ")}
          </p>
        ) : preview ? (
          <p className="text-xs text-destructive">{preview.error}</p>
        ) : null}
      </div>

      <Button
        type="primary"
        disabled={pending || !csv.trim() || preview?.ok === false}
        onClick={() => {
          startTransition(async () => {
            try {
              const next = unwrap(await importCsvPaste({ kind, csv }));
              setResult(next);
              if (next.errors === 0) {
                message.success(`Import finished: ${next.created} created, ${next.updated} updated`);
              } else {
                message.info(`Done with ${next.errors} error${next.errors === 1 ? "" : "s"}`);
              }
              router.refresh();
            } catch (err) {
              message.error(err instanceof Error ? err.message : "Import failed");
            }
          });
        }}
      >
        {pending ? "Importing…" : "Import CSV"}
      </Button>

      {result ? (
        <Card
          size="small"
          title={
            <>
              Created {result.created}, updated {result.updated}, skipped {result.skipped},
              errors {result.errors}
            </>
          }
        >
          <ul className="max-h-64 space-y-1 overflow-auto text-sm">
            {result.results.map((r) => (
              <li
                key={`${r.row}-${r.status}-${r.message}`}
                className={
                  r.status === "error"
                    ? "text-destructive"
                    : r.status === "skipped"
                      ? "text-muted-foreground"
                      : ""
                }
              >
                Row {r.row}: {r.status}. {r.message}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
