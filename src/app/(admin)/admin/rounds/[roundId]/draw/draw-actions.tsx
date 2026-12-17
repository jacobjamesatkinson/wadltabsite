"use client";

import { App, Button } from "antd";
import { LinkButton } from "@/components/link-button";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { releaseDraw, unreleaseDraw } from "@/app/actions/draws";
import { unwrap } from "@/lib/action";

export function DrawActions({
  roundId,
  drawStatus,
  incompleteRooms,
}: {
  roundId: string;
  drawStatus: "draft" | "published";
  incompleteRooms: number;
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

  return (
    <div className="flex flex-wrap gap-2">
      <LinkButton href={`/admin/rounds/${roundId}/matchups`}>Edit matchups</LinkButton>
      <LinkButton href={`/admin/rounds/${roundId}/adjudicators`}>Allocate adjudicators</LinkButton>
      {drawStatus === "draft" ? (
        <Button
          type="primary"
          disabled={pending || incompleteRooms > 0}
          title={incompleteRooms > 0 ? `${incompleteRooms} room(s) are missing a team` : undefined}
          onClick={() => run("Draw released", () => releaseDraw(roundId))}
        >
          {pending ? "Working…" : "Release draw"}
        </Button>
      ) : (
        <Button
          disabled={pending}
          onClick={() => run("Draw unreleased", () => unreleaseDraw(roundId))}
        >
          {pending ? "Working…" : "Unrelease"}
        </Button>
      )}
      <LinkButton danger href={`/admin/rounds/${roundId}/draw/delete`}>
        Delete draw
      </LinkButton>
    </div>
  );
}
