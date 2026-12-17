"use client";

import { App, Button, Input } from "antd";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { decidePostponement } from "@/app/actions/postponements";
import { unwrap } from "@/lib/action";

export function PostponementDecision({ id }: { id: string }) {
  const { message } = App.useApp();
  const router = useRouter();
  const [notes, setNotes] = useState("");
  const [pending, startTransition] = useTransition();

  function decide(status: "approved" | "rejected") {
    startTransition(async () => {
      try {
        unwrap(await decidePostponement(id, status, notes));
        message.success(`Request ${status}`);
        router.refresh();
      } catch (err) {
        message.error(err instanceof Error ? err.message : "Failed");
      }
    });
  }

  return (
    <div className="flex min-w-56 flex-col gap-2">
      <Input
        aria-label="Note to the coordinator"
        placeholder="Note (optional)"
        value={notes}
        maxLength={1000}
        onChange={(e) => setNotes(e.target.value)}
      />
      <div className="flex gap-2">
        <Button type="primary" size="small" disabled={pending} onClick={() => decide("approved")}>
          Approve
        </Button>
        <Button size="small" disabled={pending} onClick={() => decide("rejected")}>
          Reject
        </Button>
      </div>
    </div>
  );
}
