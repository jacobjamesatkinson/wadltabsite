"use client";

import { App, Button } from "antd";
import { LinkButton } from "@/components/link-button";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { confirmBallot, discardBallot } from "@/app/actions/ballots";
import { unwrap } from "@/lib/action";

/**
 * Tabbycat-style per-debate actions: Enter / Edit / Confirm / Discard.
 * `ballotId` is the live ballot (null = no ballot yet).
 */
export function BallotReviewActions({
  debateId,
  roundId,
  ballotId,
  status,
  editHref,
}: {
  debateId: string;
  roundId: string;
  ballotId: string | null;
  status: "none" | "unconfirmed" | "confirmed";
  editHref?: string;
}) {
  const { message, modal } = App.useApp();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const href = editHref ?? `/admin/rounds/${roundId}/results/${debateId}/ballot`;

  const run = (label: string, fn: () => Promise<unknown>) =>
    startTransition(async () => {
      try {
        const res = unwrap(await fn()) as { laterDrawWarning?: string | null } | void;
        message.success(label);
        if (res && "laterDrawWarning" in res && res.laterDrawWarning)
          message.info(res.laterDrawWarning);
        router.refresh();
      } catch (err) {
        message.error(err instanceof Error ? err.message : "Failed");
      }
    });

  if (status === "none" || !ballotId) {
    return (
      <LinkButton type="primary" size="small" href={href}>
        Enter ballot
      </LinkButton>
    );
  }

  return (
    <div className="flex justify-end gap-1.5">
      <LinkButton size="small" href={href}>
        {status === "confirmed" ? "Re-enter" : "Edit"}
      </LinkButton>
      {status === "unconfirmed" ? (
        <Button
          type="primary"
          size="small"
          disabled={pending}
          onClick={() => run("Ballot confirmed", () => confirmBallot(ballotId))}
        >
          Confirm
        </Button>
      ) : null}
      <Button
        size="small"
        type="text"
        disabled={pending}
        onClick={() =>
          modal.confirm({
            title:
              status === "confirmed"
                ? "Discard the confirmed result for this debate?"
                : "Discard this ballot?",
            okText: "Discard",
            okButtonProps: { danger: true },
            onOk: () => run("Ballot discarded", () => discardBallot(ballotId)),
          })
        }
      >
        Discard
      </Button>
    </div>
  );
}
