"use client";

import { App, Button, Card, Descriptions, Input, Popover } from "antd";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addRound, deleteRound, updateRound } from "@/app/actions/competitions";
import { DeleteButton } from "@/components/delete-button";
import { EditIconButton } from "@/components/row-actions";
import { StatusTag } from "@/components/status-tag";
import { MondayDatePicker } from "@/components/monday-date-picker";
import { StaticTable } from "@/components/static-table";
import { unwrap } from "@/lib/action";
import { formatDisplayDate, parseLocalDate, rosterSchedule } from "@/lib/roster/dates";

export type RoundRow = {
  id: string;
  name: string;
  number: number;
  /** YYYY-MM-DD or empty */
  date: string;
  drawStatus: string;
};

function nextMondayIso() {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  const day = d.getDay();
  const add = day === 1 ? 0 : day === 0 ? 1 : 8 - day;
  d.setDate(d.getDate() + add);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dayNum = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dayNum}`;
}

export function RoundsManager({
  competitionId,
  rounds,
}: {
  competitionId: string;
  rounds: RoundRow[];
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [number, setNumber] = useState(String((rounds.at(-1)?.number ?? 0) + 1));
  const [startDate, setStartDate] = useState(nextMondayIso());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editNumber, setEditNumber] = useState("");
  const [editDate, setEditDate] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rounds;
    return rounds.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        String(r.number).includes(q) ||
        r.drawStatus.toLowerCase().includes(q)
    );
  }, [rounds, query]);

  const previewSchedule = useMemo(() => {
    try {
      return rosterSchedule(parseLocalDate(startDate));
    } catch {
      return null;
    }
  }, [startDate]);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <label htmlFor="round-search">Search rounds</label>
        <Input
          id="round-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, number, status…"
        />
      </div>

      <Card>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            startTransition(async () => {
              try {
                unwrap(await addRound(competitionId, name, Number(number), startDate));
                message.success("Round added");
                setName("");
                setNumber(String(Number(number) + 1));
                router.refresh();
              } catch (err) {
                message.error(err instanceof Error ? err.message : "Failed");
              }
            });
          }}
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="new-round-name">Round name</label>
              <Input
                id="new-round-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Round 1"
                required
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="new-round-number">Number</label>
              <Input
                id="new-round-number"
                type="number"
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="space-y-1 max-w-sm">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="new-round-start">Start date (Monday)</label>
              {previewSchedule ? (
                <Popover
                  trigger={["hover", "click"]}
                  placement="bottomRight"
                  title="Roster calendar"
                  content={
                    <Descriptions
                      size="small"
                      column={1}
                      items={previewSchedule.map((row) => ({
                        key: row.label,
                        label: row.label,
                        children: formatDisplayDate(row.date),
                      }))}
                    />
                  }
                >
                  <Button size="small">
                    Roster calendar
                  </Button>
                </Popover>
              ) : null}
            </div>
            <MondayDatePicker id="new-round-start" value={startDate} onChange={setStartDate} />
          </div>
          <Button type="primary" htmlType="submit" disabled={pending || !name || !startDate}>
            Add round
          </Button>
        </form>
      </Card>

      <StaticTable
        ariaLabel="Rounds"
        emptyText="No rounds found"
        columns={[
          { title: "#", className: "w-20" },
          { title: "Name" },
          { title: "Start (Monday)" },
          { title: "Draw" },
          { title: "Actions", align: "end" },
        ]}
        rows={filtered.map((r) => ({
          key: r.id,
          cells:
            editingId === r.id
              ? [
                  <Input
                    key="1"
                    type="number"
                    aria-label="Number"
                    value={editNumber}
                    onChange={(e) => setEditNumber(e.target.value)}
                  />,
                  <Input
                    key="2"
                    aria-label="Name"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                  />,
                  <MondayDatePicker key="date" value={editDate} onChange={setEditDate} />,
                  <StatusTag key="status" status={r.drawStatus} label={r.drawStatus === "none" ? "No draw" : undefined} />,
                  <div key="3" className="flex justify-end gap-2">
                    <Button
                      type="primary"
                      size="small"
                      disabled={pending || !editDate}
                      onClick={() =>
                        startTransition(async () => {
                          try {
                            unwrap(
                              await updateRound(r.id, {
                                name: editName,
                                number: Number(editNumber),
                                date: editDate,
                              })
                            );
                            message.success("Round updated");
                            setEditingId(null);
                            router.refresh();
                          } catch (err) {
                            message.error(err instanceof Error ? err.message : "Failed");
                          }
                        })
                      }
                    >
                      Save
                    </Button>
                    <Button size="small" onClick={() => setEditingId(null)}>
                      Cancel
                    </Button>
                  </div>,
                ]
              : [
                  r.number,
                  <Link key="name" href={`/admin/rounds/${r.id}`}>
                    {r.name}
                  </Link>,
                  r.date ? formatDisplayDate(parseLocalDate(r.date)) : "—",
                  <StatusTag key="status" status={r.drawStatus} label={r.drawStatus === "none" ? "No draw" : undefined} />,
                  <div key="4" className="flex justify-end gap-1">
                    <EditIconButton
                      label={`Edit ${r.name}`}
                      onClick={() => {
                        setEditingId(r.id);
                        setEditName(r.name);
                        setEditNumber(String(r.number));
                        setEditDate(r.date);
                      }}
                    />
                    <DeleteButton
                      iconOnly
                      label={`Delete ${r.name}`}
                      confirmTitle={`Delete ${r.name}?`}
                      confirmDescription="This cannot be undone."
                      onDelete={async () => {
                        unwrap(await deleteRound(r.id));
                        router.refresh();
                      }}
                    />
                  </div>,
                ],
        }))}
      />
    </div>
  );
}
