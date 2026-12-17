"use client";

import { App, Button, Card } from "antd";
import { LinkButton } from "@/components/link-button";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { releaseDraw, unreleaseDraw } from "@/app/actions/draws";
import { unwrap } from "@/lib/action";

export function DisplayActions({
  roundId,
  drawStatus,
  blockers,
}: {
  roundId: string;
  drawStatus: "none" | "draft" | "published";
  blockers: string[];
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const run = (label: string, fn: () => Promise<unknown>) =>
    startTransition(async () => {
      try {
        unwrap(await fn());
        message.success(label);
        router.refresh();
      } catch (err) {
        message.error(err instanceof Error ? err.message : "Failed");
      }
    });

  if (drawStatus === "none") {
    return (
      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-muted-foreground">There is no draw to release yet.</p>
          <LinkButton type="primary" href={`/admin/rounds/${roundId}/draw`}>
            Create draw
          </LinkButton>
        </div>
      </Card>
    );
  }

  if (drawStatus === "published") {
    return (
      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <p className="w-full text-sm text-muted-foreground">
            The draw is live on the public board and in coordinator and adjudicator dashboards.
            Unrelease to hide it while you make changes, or edit matchups and allocations directly.
          </p>
          <Button
            disabled={pending}
            onClick={() => run("Draw unreleased", () => unreleaseDraw(roundId))}
          >
            {pending ? "Working…" : "Unrelease draw"}
          </Button>
          <LinkButton danger href={`/admin/rounds/${roundId}/draw/delete`}>
            Delete draw
          </LinkButton>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Releasing makes the draw visible to teams, coordinators and adjudicators.
        </p>
        {blockers.length > 0 ? (
          <ul className="list-inside list-disc text-sm text-destructive">
            {blockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        ) : null}
        <Button
          type="primary"
          disabled={pending || blockers.length > 0}
          onClick={() => run("Draw released", () => releaseDraw(roundId))}
        >
          {pending ? "Releasing…" : "Release draw"}
        </Button>
      </div>
    </Card>
  );
}
