"use client";

import { App, Button, Card, Input } from "antd";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createDivision, deleteDivision, updateDivision } from "@/app/actions/competitions";
import { DeleteButton } from "@/components/delete-button";
import { DivisionChip } from "@/components/division-chip";
import { EditIconButton } from "@/components/row-actions";
import { StaticTable } from "@/components/static-table";
import { unwrap } from "@/lib/action";

export type DivisionRow = {
  id: string;
  name: string;
  sortOrder: number;
  chipColor: string | null;
  teamCount: number;
};

export function DivisionsManager({
  competitionId,
  divisions,
}: {
  competitionId: string;
  divisions: DivisionRow[];
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [chipColor, setChipColor] = useState("#3B82F6");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editSortOrder, setEditSortOrder] = useState(0);
  const [editChipColor, setEditChipColor] = useState("#3B82F6");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? divisions.filter((d) => d.name.toLowerCase().includes(q)) : divisions;
    return [...list].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  }, [divisions, query]);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <label htmlFor="division-search">Search divisions</label>
        <Input
          id="division-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name…"
        />
      </div>

      <Card>
        <form
          className="grid gap-3 sm:grid-cols-[1fr_auto_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            startTransition(async () => {
              try {
                unwrap(
                  await createDivision({
                    competitionId,
                    name,
                    chipColor,
                  })
                );
                message.success("Division added");
                setName("");
                router.refresh();
              } catch (err) {
                message.error(err instanceof Error ? err.message : "Failed");
              }
            });
          }}
        >
          <div className="space-y-1">
            <label htmlFor="new-division-name">New division name</label>
            <Input
              id="new-division-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Novice A"
              required
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="new-division-color" className="block">
              Chip colour
            </label>
            <Input
              id="new-division-color"
              type="color"
              value={chipColor}
              onChange={(e) => setChipColor(e.target.value)}
              className="h-9 w-14 cursor-pointer p-1"
            />
          </div>
          <div className="flex items-end">
            <Button type="primary" htmlType="submit" disabled={pending || !name.trim()}>
              Add division
            </Button>
          </div>
        </form>
      </Card>

      <StaticTable
        ariaLabel="Divisions"
        emptyText="No divisions found"
        columns={[
          { title: "Sort", className: "w-24" },
          { title: "Division" },
          { title: "Colour", className: "w-28" },
          { title: "Teams" },
          { title: "Actions", align: "end" },
        ]}
        rows={filtered.map((d) => ({
          key: d.id,
          cells:
            editingId === d.id
              ? [
                  <Input
                    key="1"
                    type="number"
                    aria-label="Sort order"
                    value={editSortOrder}
                    onChange={(e) => setEditSortOrder(Number(e.target.value))}
                    className="w-20"
                  />,
                  <Input
                    key="2"
                    aria-label="Name"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    autoFocus
                  />,
                  <Input
                    key="3"
                    type="color"
                    aria-label="Chip colour"
                    value={editChipColor}
                    onChange={(e) => setEditChipColor(e.target.value)}
                    className="h-9 w-14 cursor-pointer p-1"
                  />,
                  d.teamCount,
                  <div key="4" className="flex justify-end gap-2">
                    <Button
                      type="primary"
                      size="small"
                      disabled={pending || !editName.trim()}
                      onClick={() =>
                        startTransition(async () => {
                          try {
                            unwrap(
                              await updateDivision(d.id, {
                                name: editName,
                                sortOrder: editSortOrder,
                                chipColor: editChipColor,
                              })
                            );
                            message.success("Division updated");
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
                  d.sortOrder,
                  <DivisionChip key="5" name={d.name} color={d.chipColor} />,
                  d.chipColor ? (
                    <span
                      key="colour"
                      className="inline-flex items-center gap-2 text-xs text-muted-foreground"
                    >
                      <span
                        className="inline-block size-4 rounded-sm"
                        style={{ backgroundColor: d.chipColor }}
                        aria-hidden
                      />
                      {d.chipColor}
                    </span>
                  ) : (
                    <span key="colour" className="text-muted-foreground">
                      —
                    </span>
                  ),
                  d.teamCount,
                  <div key="6" className="flex justify-end gap-1">
                    <EditIconButton
                      label={`Edit ${d.name}`}
                      onClick={() => {
                        setEditingId(d.id);
                        setEditName(d.name);
                        setEditSortOrder(d.sortOrder);
                        setEditChipColor(d.chipColor ?? "#3B82F6");
                      }}
                    />
                    <DeleteButton
                      iconOnly
                      label={`Delete ${d.name}`}
                      confirmTitle={`Delete ${d.name}?`}
                      confirmDescription={
                        d.teamCount > 0
                          ? "This division still has teams and cannot be deleted until they are reassigned."
                          : "This cannot be undone."
                      }
                      onDelete={async () => {
                        unwrap(await deleteDivision(d.id));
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
