"use client";

import { App, Button, Card, Input } from "antd";
import { useState, useTransition } from "react";
import { getOrCreateTeamAccessLink, regenerateTeamAccessLink } from "@/app/actions/teams";
import { unwrap } from "@/lib/action";

export function TeamPrivateLink({
  teamId,
  initialUrl,
  hasActiveLink,
}: {
  teamId: string;
  initialUrl: string | null;
  hasActiveLink: boolean;
}) {
  const { message, modal } = App.useApp();
  const [url, setUrl] = useState(initialUrl);
  const [pending, startTransition] = useTransition();

  function copy(value: string) {
    void navigator.clipboard.writeText(value);
    message.success("Private link copied");
  }

  return (
    <Card>
      <div className="space-y-3">
        <div>
          <h2 className="text-base font-semibold">Private team URL</h2>
          <p className="text-xs text-muted-foreground">
            This link stays the same until you regenerate it.
          </p>
        </div>
        {url ? (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              aria-label="Private team URL"
              readOnly
              value={url}
              className="font-mono text-xs"
            />
            <Button disabled={pending} onClick={() => copy(url)}>
              Copy
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {hasActiveLink
              ? "This team has a working link, but it can no longer be shown. Regenerate it to get a new one."
              : "No private link yet."}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {!url && !hasActiveLink ? (
            <Button
              type="primary"
              size="small"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  try {
                    const result = unwrap(await getOrCreateTeamAccessLink(teamId, true));
                    setUrl(result.url);
                    copy(result.url);
                  } catch (err) {
                    message.error(err instanceof Error ? err.message : "Failed");
                  }
                })
              }
            >
              {pending ? "Creating…" : "Create private link"}
            </Button>
          ) : (
            <Button
              size="small"
              disabled={pending}
              onClick={() =>
                modal.confirm({
                  title: "Regenerate this link?",
                  content: "The old URL will stop working.",
                  okText: "Regenerate",
                  onOk: () =>
                    startTransition(async () => {
                      try {
                        const result = unwrap(await regenerateTeamAccessLink(teamId, true));
                        setUrl(result.url);
                        copy(result.url);
                        message.success("New private link created");
                      } catch (err) {
                        message.error(err instanceof Error ? err.message : "Failed");
                      }
                    }),
                })
              }
            >
              {pending ? "Regenerating…" : "Regenerate link"}
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
