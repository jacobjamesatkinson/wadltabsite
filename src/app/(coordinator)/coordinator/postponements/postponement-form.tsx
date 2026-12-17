"use client";

import { EmptyNote } from "@/components/empty-note";
import { App, Button, Card, Input, Select } from "antd";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { requestPostponement } from "@/app/actions/postponements";
import { unwrap } from "@/lib/action";

export function PostponementForm({ debates }: { debates: Array<{ id: string; label: string }> }) {
  const { message } = App.useApp();
  const router = useRouter();
  const [debateId, setDebateId] = useState(debates[0]?.id ?? "");
  const [reason, setReason] = useState("");

  if (debates.length === 0) {
    return <EmptyNote>No eligible debates.</EmptyNote>;
  }

  return (
    <Card title="New request">
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            unwrap(await requestPostponement(debateId, reason));
            message.success("Request submitted");
            setReason("");
            router.refresh();
          } catch (err) {
            message.error(err instanceof Error ? err.message : "Failed");
          }
        }}
      >
        <Select
          className="w-full"
          aria-label="Debate"
          showSearch={{ optionFilterProp: "label" }}
          value={debateId}
          onChange={setDebateId}
          options={debates.map((d) => ({ value: d.id, label: d.label }))}
        />
        <Input.TextArea
          aria-label="Reason for postponement"
          placeholder="Reason for postponement"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          required
        />
        <Button type="primary" htmlType="submit">
          Submit request
        </Button>
      </form>
    </Card>
  );
}
