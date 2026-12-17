"use client";

import { Alert, App, Button } from "antd";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { approveSpeakerDeletion, rejectSpeakerDeletion } from "@/app/actions/teams";
import { unwrap } from "@/lib/action";

export function SpeakerDeletionRequests({
  requests,
}: {
  requests: Array<{ id: string; speakerName: string }>;
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  if (requests.length === 0) return null;

  return (
    <Alert
      type="warning"
      showIcon
      title="Pending speaker removals"
      description={
        <>
          <p>
            These speakers appear on a ballot, so the team requested admin approval to remove them.
          </p>
          <ul className="divide-y">
            {requests.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
              >
                <span>{r.speakerName}</span>
                <div className="flex gap-2">
                  <Button
                    size="small"
                    disabled={pending}
                    onClick={() => {
                      startTransition(async () => {
                        try {
                          unwrap(await rejectSpeakerDeletion(r.id));
                          message.success("Removal request rejected");
                          router.refresh();
                        } catch (err) {
                          message.error(err instanceof Error ? err.message : "Failed");
                        }
                      });
                    }}
                  >
                    Reject
                  </Button>
                  <Button
                    type="primary"
                    size="small"
                    disabled={pending}
                    onClick={() => {
                      startTransition(async () => {
                        try {
                          unwrap(await approveSpeakerDeletion(r.id));
                          message.success("Speaker removed");
                          router.refresh();
                        } catch (err) {
                          message.error(err instanceof Error ? err.message : "Failed");
                        }
                      });
                    }}
                  >
                    Approve removal
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      }
    />
  );
}
