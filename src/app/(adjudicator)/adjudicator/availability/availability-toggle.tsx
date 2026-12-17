"use client";

import { App, Button } from "antd";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setAdjudicatorTimeslotAvailability } from "@/app/actions/availability";
import { unwrap } from "@/lib/action";

export function AvailabilityToggle({
  roundId,
  adjudicatorId,
  timeslotId,
  available,
  disabled,
}: {
  roundId: string;
  adjudicatorId: string;
  timeslotId: string;
  available: boolean;
  disabled?: boolean;
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      size="small"
      type={available ? "primary" : "default"}
      disabled={disabled || pending}
      onClick={() =>
        startTransition(async () => {
          try {
            unwrap(
              await setAdjudicatorTimeslotAvailability(
                roundId,
                adjudicatorId,
                timeslotId,
                !available
              )
            );
            router.refresh();
          } catch (err) {
            message.error(err instanceof Error ? err.message : "Failed");
          }
        })
      }
    >
      {available ? "Available" : "Unavailable"}
    </Button>
  );
}
