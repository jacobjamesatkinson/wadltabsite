"use client";

import { App, Button, Input, Modal, Popover, Radio, Table } from "antd";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addSpeaker, mergeSpeakers, removeSpeaker } from "@/app/actions/teams";
import { DeleteButton } from "@/components/delete-button";
import { unwrap } from "@/lib/action";
import { formatSpeakerScore, type SpeakerRound } from "@/lib/speakers/format";

export type SpeakerManagerRow = {
  id: string;
  name: string;
  speeches: number;
  average: number | null;
  deviation: number | null;
  divisionRank: number | null;
  divisionRankOf: number | null;
  rounds: SpeakerRound[];
};

function SpeechesGiven({
  speeches,
  rounds,
  linkDebates,
}: {
  speeches: number;
  rounds: SpeakerRound[];
  linkDebates: boolean;
}) {
  if (speeches === 0) return <span>0</span>;
  const list = (
    <ul className="m-0 list-none space-y-1 p-0">
      {rounds.map((round) => (
        <li key={round.debateId}>
          {linkDebates ? (
            <Link href={`/admin/debates/${round.debateId}`}>{round.round}</Link>
          ) : (
            round.round
          )}
        </li>
      ))}
    </ul>
  );
  return (
    <Popover trigger={["hover", "focus"]} content={list}>
      <span
        tabIndex={0}
        className="cursor-help underline decoration-dotted underline-offset-2"
      >
        {speeches}
      </span>
    </Popover>
  );
}

export function SpeakersManager({
  teamId,
  speakers,
  linkDebates = true,
}: {
  teamId: string;
  speakers: SpeakerManagerRow[];
  /** Admin debate records. Coordinators see the round names without those links. */
  linkDebates?: boolean;
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [correctName, setCorrectName] = useState("");
  const [pending, startTransition] = useTransition();

  const chosen = useMemo(
    () => speakers.filter((speaker) => selected.includes(speaker.id)),
    [speakers, selected]
  );

  const dash = (value: string | null) =>
    value ?? <span className="text-muted-foreground">—</span>;

  return (
    <div className="space-y-3">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            try {
              unwrap(await addSpeaker(teamId, name));
              message.success("Speaker added");
              setName("");
              router.refresh();
            } catch (err) {
              message.error(err instanceof Error ? err.message : "Failed");
            }
          });
        }}
      >
        <div className="min-w-[200px] flex-1 space-y-1">
          <label htmlFor="speaker-name">Add speaker</label>
          <Input
            id="speaker-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full name"
            required
          />
        </div>
        <Button type="primary" htmlType="submit" disabled={pending || !name.trim()}>
          Add
        </Button>
        <Button
          disabled={pending || chosen.length !== 2}
          onClick={() => {
            setCorrectName(chosen[0]?.name ?? "");
            setMergeOpen(true);
          }}
        >
          Merge
        </Button>
      </form>

      <Table
        size="medium"
        rowKey="id"
        pagination={false}
        aria-label="Speakers"
        locale={{ emptyText: "No speakers listed" }}
        dataSource={speakers}
        rowSelection={{
          selectedRowKeys: selected,
          onChange: (keys) => setSelected(keys.map(String)),
        }}
        columns={[
          { title: "Name", dataIndex: "name" },
          {
            title: "Speeches given",
            dataIndex: "speeches",
            render: (_value, row) => (
              <SpeechesGiven
                speeches={row.speeches}
                rounds={row.rounds}
                linkDebates={linkDebates}
              />
            ),
          },
          {
            title: "Avg",
            dataIndex: "average",
            render: (value: number | null) => dash(formatSpeakerScore(value)),
          },
          {
            title: "Std deviation",
            dataIndex: "deviation",
            render: (value: number | null) => dash(formatSpeakerScore(value)),
          },
          {
            title: "Speaker ranking",
            width: 72,
            render: (_value, row) => dash(row.divisionRank == null ? null : String(row.divisionRank)),
          },
          {
            title: "",
            align: "right",
            render: (_value, row) => (
              <DeleteButton
                label="Remove"
                confirmTitle={`Remove ${row.name}?`}
                confirmDescription="They will be removed from this team."
                onDelete={async () => {
                  unwrap(await removeSpeaker(row.id));
                  setSelected((current) => current.filter((id) => id !== row.id));
                  router.refresh();
                }}
              />
            ),
          },
        ]}
      />

      <Modal
        open={mergeOpen}
        title="Merge speakers"
        okText="Merge"
        confirmLoading={pending}
        onCancel={() => setMergeOpen(false)}
        onOk={() => {
          if (chosen.length !== 2) return;
          startTransition(async () => {
            try {
              unwrap(
                await mergeSpeakers({
                  teamId,
                  speakerIds: [chosen[0].id, chosen[1].id],
                  name: correctName,
                })
              );
              message.success("Speakers merged");
              setMergeOpen(false);
              setSelected([]);
              router.refresh();
            } catch (err) {
              message.error(err instanceof Error ? err.message : "Failed");
            }
          });
        }}
      >
        <p className="mb-3 text-sm">
          {chosen.map((speaker) => speaker.name).join(" and ")} will be treated as one speaker.
          Choose the correct name.
        </p>
        <Radio.Group
          className="flex flex-col gap-2"
          value={correctName}
          onChange={(e) => setCorrectName(e.target.value)}
        >
          {chosen.map((speaker) => (
            <Radio key={speaker.id} value={speaker.name}>
              {speaker.name}
            </Radio>
          ))}
        </Radio.Group>
      </Modal>
    </div>
  );
}
