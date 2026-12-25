"use client";

import { App, Card, Progress, Switch } from "antd";
import { LinkButton } from "@/components/link-button";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  setAdjudicatorRoundAvailability,
  setRoomAvailability,
  setTeamAvailability,
  type AvailabilityItem,
} from "@/app/actions/availability";
import { unwrap } from "@/lib/action";
import { cn } from "@/lib/utils";
import { EditOutlined } from "@ant-design/icons";

function AvailabilityCard({
  title,
  items,
  editHref,
  editLabel,
  onToggle,
}: {
  title: string;
  items: AvailabilityItem[];
  editHref: string;
  editLabel: string;
  onToggle: (id: string, available: boolean) => Promise<void>;
}) {
  const { message } = App.useApp();
  const [pending, startTransition] = useTransition();
  const availableCount = items.filter((i) => i.available).length;
  const total = items.length;
  const pct = total === 0 ? 0 : Math.round((availableCount / total) * 100);

  return (
    <Card
      title={title}
      actions={[
        <LinkButton key="edit" size="small" href={editHref} icon={<EditOutlined />}>
          {editLabel}
        </LinkButton>,
      ]}
    >
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-muted-foreground">Available</span>
        <span className="font-semibold tabular-nums">
          {availableCount}/{total}
        </span>
      </div>
      <Progress percent={pct} showInfo={false} aria-label={`${title} available`} />
      <ul className="mt-3 max-h-64 overflow-y-auto">
        {items.map((item) => (
          <li key={item.id}>
            <label className="flex cursor-pointer items-center justify-between gap-3 py-2 pe-2 text-sm">
              <span className="min-w-0">
                <span
                  className={cn("block truncate", !item.available && "text-muted-foreground")}
                >
                  {item.name}
                </span>
                {item.note && item.href ? (
                  <Link href={item.href} className="plain-link block text-xs text-muted-foreground!">
                    {item.note}
                  </Link>
                ) : null}
              </span>
              <Switch
                size="small"
                checked={item.available}
                disabled={pending}
                onChange={(available) =>
                  startTransition(async () => {
                    try {
                      await onToggle(item.id, available);
                    } catch (err) {
                      message.error(err instanceof Error ? err.message : "Update failed");
                    }
                  })
                }
              />
            </label>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function AvailabilityPanel({
  roundId,
  teams,
  adjudicators,
  rooms,
}: {
  roundId: string;
  teams: AvailabilityItem[];
  adjudicators: AvailabilityItem[];
  rooms: AvailabilityItem[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function refreshAfter(fn: () => Promise<void | { error: string }>) {
    setBusy(true);
    try {
      unwrap(await fn());
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cn("grid gap-4 md:grid-cols-3", busy && "pointer-events-none opacity-70")}>
      <AvailabilityCard
        title="Teams"
        items={teams}
        editHref={`/admin/teams`}
        editLabel="Edit team availability"
        onToggle={(id, available) =>
          refreshAfter(() => setTeamAvailability(roundId, id, available))
        }
      />
      <AvailabilityCard
        title="Adjudicators"
        items={adjudicators}
        editHref={`/admin/adjudicators`}
        editLabel="Edit adjudicator availability"
        onToggle={(id, available) =>
          refreshAfter(() => setAdjudicatorRoundAvailability(roundId, id, available))
        }
      />
      <AvailabilityCard
        title="Rooms"
        items={rooms}
        editHref={`/admin/venues`}
        editLabel="Edit room availability"
        onToggle={(id, available) =>
          refreshAfter(() => setRoomAvailability(roundId, id, available))
        }
      />
    </div>
  );
}
