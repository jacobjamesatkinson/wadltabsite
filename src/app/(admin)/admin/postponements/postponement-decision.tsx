"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { decidePostponement } from "@/app/actions/postponements";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { unwrap } from "@/lib/action";

export function PostponementDecision({ id }: { id: string }) {
  const router = useRouter();
  const [notes, setNotes] = useState("");
  const [pending, startTransition] = useTransition();

  function decide(status: "approved" | "rejected") {
    startTransition(async () => {
      try {
        unwrap(await decidePostponement(id, status, notes));
        toast.success(`Request ${status}`);
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed");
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
        <Button size="sm" disabled={pending} onClick={() => decide("approved")}>
          Approve
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => decide("rejected")}
        >
          Reject
        </Button>
      </div>
    </div>
  );
}
