"use client";

import { Alert, App, Button, Card, Input } from "antd";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteDraw } from "@/app/actions/draws";
import { unwrap } from "@/lib/action";

export function DeleteDrawForm({
  roundId,
  roundName,
  isReleased,
  counts,
}: {
  roundId: string;
  roundName: string;
  isReleased: boolean;
  counts: { debates: number; byes: number; allocations: number; ballots: number };
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirm, setConfirm] = useState("");
  const needsTyping = isReleased || counts.ballots > 0;
  const canDelete = !needsTyping || confirm.trim().toLowerCase() === "delete";

  return (
    <Card className="max-w-xl">
      <div className="space-y-5">
        <div className="space-y-1">
          <h2 className="font-medium">What will be deleted for {roundName}</h2>
          <ul className="list-inside list-disc text-sm text-muted-foreground">
            <li>
              {counts.debates} debate{counts.debates === 1 ? "" : "s"} (all matchups, sides and
              rooms)
            </li>
            <li>
              {counts.byes} bye{counts.byes === 1 ? "" : "s"}
            </li>
            <li>
              {counts.allocations} adjudicator allocation{counts.allocations === 1 ? "" : "s"}
            </li>
            <li className={counts.ballots > 0 ? "font-medium text-destructive" : ""}>
              {counts.ballots} ballot{counts.ballots === 1 ? "" : "s"}
              {counts.ballots > 0
                ? ". Results for this round will be lost and team standings recalculated."
                : ""}
            </li>
          </ul>
        </div>

        {isReleased ? (
          <Alert
            type="warning"
            showIcon
            title="This draw is released. Deleting it removes it from the public draw, coordinator and
          adjudicator views immediately."
          />
        ) : null}

        {needsTyping ? (
          <div className="space-y-1.5">
            <label htmlFor="confirm">
              Type <span className="font-mono">delete</span> to confirm
            </label>
            <Input
              id="confirm"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="off"
            />
          </div>
        ) : null}

        <Button
          color="default"
          variant="solid"
          disabled={pending || !canDelete}
          onClick={() =>
            startTransition(async () => {
              try {
                unwrap(await deleteDraw(roundId));
                message.success("Draw deleted");
                router.push(`/admin/rounds/${roundId}/draw`);
                router.refresh();
              } catch (err) {
                message.error(err instanceof Error ? err.message : "Failed to delete draw");
              }
            })
          }
        >
          {pending ? "Deleting…" : "Delete draw"}
        </Button>
      </div>
    </Card>
  );
}
