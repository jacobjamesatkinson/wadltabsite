"use client";

import { App, Button, Card, Input } from "antd";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createCompetitionTimeslot,
  deleteCompetitionTimeslot,
  updateCompetitionTimeslot,
} from "@/app/actions/timeslots";
import { DeleteButton } from "@/components/delete-button";
import { EditIconButton } from "@/components/row-actions";
import { StaticTable } from "@/components/static-table";
import { unwrap } from "@/lib/action";
import { formatTimeslotTime } from "@/lib/timeslots/format";

export type TimeslotRow = {
  id: string;
  startsAt: string;
  teamCount: number;
};

export function TimeslotsManager({
  competitionId,
  timeslots,
}: {
  competitionId: string;
  timeslots: TimeslotRow[];
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [startsAt, setStartsAt] = useState("16:00");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStartsAt, setEditStartsAt] = useState("16:00");

  const sorted = useMemo(
    () => [...timeslots].sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    [timeslots]
  );

  return (
    <div className="space-y-6">
      <Card>
        <form
          className="grid gap-3 sm:grid-cols-[1fr_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            startTransition(async () => {
              try {
                unwrap(await createCompetitionTimeslot({ competitionId, startsAt }));
                message.success("Timeslot added");
                router.refresh();
              } catch (err) {
                message.error(err instanceof Error ? err.message : "Failed");
              }
            });
          }}
        >
          <div className="space-y-1">
            <label htmlFor="new-timeslot-time">Start time</label>
            <Input
              id="new-timeslot-time"
              type="time"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              required
            />
          </div>
          <div className="flex items-end">
            <Button type="primary" htmlType="submit" disabled={pending || !startsAt}>
              Add timeslot
            </Button>
          </div>
        </form>
      </Card>

      <StaticTable
        ariaLabel="Timeslots"
        emptyText="No timeslots yet"
        columns={[
          { title: "Time" },
          { title: "Teams", className: "w-24" },
          { title: "Actions", align: "end", className: "w-40" },
        ]}
        rows={sorted.map((slot) => ({
          key: slot.id,
          cells: [
            editingId === slot.id ? (
              <Input
                type="time"
                aria-label="Start time"
                value={editStartsAt}
                onChange={(e) => setEditStartsAt(e.target.value)}
                className="h-8 w-36"
              />
            ) : (
              formatTimeslotTime(slot.startsAt)
            ),
            slot.teamCount,
            editingId === slot.id ? (
              <div className="flex justify-end gap-2">
                <Button
                  type="primary"
                  size="small"
                  disabled={pending || !editStartsAt}
                  onClick={() => {
                    startTransition(async () => {
                      try {
                        unwrap(
                          await updateCompetitionTimeslot(slot.id, {
                            startsAt: editStartsAt,
                          })
                        );
                        message.success("Timeslot updated");
                        setEditingId(null);
                        router.refresh();
                      } catch (err) {
                        message.error(err instanceof Error ? err.message : "Failed");
                      }
                    });
                  }}
                >
                  Save
                </Button>
                <Button size="small" onClick={() => setEditingId(null)}>
                  Cancel
                </Button>
              </div>
            ) : (
              <div className="flex justify-end gap-2">
                <EditIconButton
                  label={`Edit ${formatTimeslotTime(slot.startsAt)}`}
                  onClick={() => {
                    setEditingId(slot.id);
                    setEditStartsAt(slot.startsAt);
                  }}
                />
                <DeleteButton
                  iconOnly
                  label={`Delete ${formatTimeslotTime(slot.startsAt)}`}
                  confirmTitle={`Delete ${formatTimeslotTime(slot.startsAt)}?`}
                  confirmDescription={
                    slot.teamCount > 0
                      ? "This timeslot is still in use. Reassign its teams first."
                      : "This cannot be undone."
                  }
                  onDelete={async () => {
                    unwrap(await deleteCompetitionTimeslot(slot.id));
                  }}
                />
              </div>
            ),
          ],
        }))}
      />
    </div>
  );
}
