"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { App, Button, Card, Checkbox, Input, Select } from "antd";
import { addSpeakerFromBallot, submitBallot } from "@/app/actions/ballots";
import type { ScoreConfig } from "@/db/schema";
import { unwrap } from "@/lib/action";
import type { BallotTeam, BallotVersion } from "@/lib/ballots/load";
import { validateBallot, type SpeechInput } from "@/lib/ballots/validate";
import { cn } from "@/lib/utils";

type SideKey = "affirmative" | "negative";
type SpeakerOption = { id: string; name: string };

function emptySpeeches(n: number): SpeechInput[] {
  return Array.from({ length: n }, (_, i) => ({
    position: i + 1,
    speakerId: null,
    score: null,
    ghost: false,
  }));
}

function fromVersion(v: BallotVersion | null, side: SideKey, n: number): SpeechInput[] {
  if (!v) return emptySpeeches(n);
  const rows = v.speeches[side];
  return Array.from({ length: n }, (_, i) => {
    const r = rows.find((x) => x.position === i + 1);
    return {
      position: i + 1,
      speakerId: r?.speakerId ?? null,
      score: r?.score ?? null,
      ghost: r?.ghost ?? false,
    };
  });
}

function normalizeName(name: string) {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export function BallotForm({
  debateId,
  affirmative,
  negative,
  scores,
  existing,
  canConfirm,
  returnTo,
}: {
  debateId: string;
  affirmative: BallotTeam;
  negative: BallotTeam;
  scores: ScoreConfig;
  /** Ballot being edited (unconfirmed). A new version replaces it. */
  existing: BallotVersion | null;
  canConfirm: boolean;
  returnTo: string;
}) {
  const router = useRouter();
  const { message } = App.useApp();
  const [pending, startTransition] = React.useTransition();
  const [aff, setAff] = React.useState<SpeechInput[]>(() =>
    fromVersion(existing, "affirmative", scores.speakersPerTeam)
  );
  const [neg, setNeg] = React.useState<SpeechInput[]>(() =>
    fromVersion(existing, "negative", scores.speakersPerTeam)
  );
  const [winnerOverride, setWinnerOverride] = React.useState<string | null>(
    existing?.winnerTeamId ?? null
  );
  const [feedback, setFeedback] = React.useState(existing?.feedback ?? "");
  const [touched, setTouched] = React.useState(false);

  const validation = validateBallot(
    {
      affirmative: { teamId: affirmative.id, speeches: aff },
      negative: { teamId: negative.id, speeches: neg },
      winnerTeamId: winnerOverride,
    },
    scores
  );
  const tied =
    validation.affTotal === validation.negTotal &&
    aff.every((s) => s.score != null) &&
    neg.every((s) => s.score != null);
  const needsWinnerChoice = tied && !scores.allowDraws && scores.allowLowPointWin;
  const showWinnerChoice = scores.allowLowPointWin;

  const submit = (confirm: boolean) =>
    startTransition(async () => {
      setTouched(true);
      if (!validation.ok) {
        message.error(
          validation.errors[0] ?? Object.values(validation.fieldErrors)[0] ?? "Ballot is incomplete"
        );
        return;
      }
      try {
        const result = unwrap(
          await submitBallot({
            debateId,
            affirmative: aff,
            negative: neg,
            winnerTeamId: winnerOverride,
            feedback: feedback || undefined,
            replaceBallotId: existing && existing.status !== "accepted" ? existing.id : null,
            confirm,
          })
        );
        message.success(
          result.confirmed ? "Ballot confirmed" : "Ballot saved — awaiting confirmation"
        );
        router.push(returnTo);
        router.refresh();
      } catch (err) {
        message.error(err instanceof Error ? err.message : "Failed to save ballot");
      }
    });

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <SidePanel
          debateId={debateId}
          label="Affirmative"
          team={affirmative}
          speeches={aff}
          onChange={setAff}
          scores={scores}
          total={validation.affTotal}
          winner={validation.winnerTeamId === affirmative.id}
          fieldErrors={touched ? validation.fieldErrors : {}}
          side="affirmative"
        />
        <SidePanel
          debateId={debateId}
          label="Negative"
          team={negative}
          speeches={neg}
          onChange={setNeg}
          scores={scores}
          total={validation.negTotal}
          winner={validation.winnerTeamId === negative.id}
          fieldErrors={touched ? validation.fieldErrors : {}}
          side="negative"
        />
      </div>

      <Card>
        <div className="grid gap-4 md:grid-cols-[1fr_auto]">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Result</p>
            {validation.winnerTeamId ? (
              <p className="text-sm">
                <span className="font-semibold">
                  {validation.winnerTeamId === affirmative.id ? affirmative.name : negative.name}
                </span>{" "}
                wins by {validation.margin} ({validation.affTotal}–{validation.negTotal})
              </p>
            ) : tied && scores.allowDraws ? (
              <p className="text-sm">
                Draw ({validation.affTotal}–{validation.negTotal})
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                {tied && !scores.allowDraws
                  ? "Totals are tied — adjust the scores."
                  : "Enter every score to see the result."}
              </p>
            )}
            {touched && validation.errors.length > 0 ? (
              <ul className="list-inside list-disc text-sm text-destructive">
                {validation.errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            ) : null}
          </div>
          {showWinnerChoice ? (
            <div className="flex flex-col gap-1">
              <label htmlFor="winner">
                Declared winner{needsWinnerChoice ? " (required)" : ""}
              </label>
              <Select
                id="winner"
                className="min-w-48"
                value={winnerOverride ?? ""}
                onChange={(value) => setWinnerOverride(value || null)}
                options={[
                  { value: "", label: "By total" },
                  { value: affirmative.id, label: affirmative.name },
                  { value: negative.id, label: negative.name },
                ]}
              />
            </div>
          ) : null}
        </div>
      </Card>

      <div className="flex flex-col gap-1">
        <label htmlFor="feedback">Notes for the tab team (optional)</label>
        <Input.TextArea
          id="feedback"
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          rows={2}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          disabled={pending}
          onClick={() => submit(false)}
          type={canConfirm ? "default" : "primary"}
        >
          {pending
            ? "Saving…"
            : existing && existing.status !== "accepted"
              ? "Save changes"
              : "Save ballot"}
        </Button>
        {canConfirm ? (
          <Button type="primary" disabled={pending} onClick={() => submit(true)}>
            {pending ? "Saving…" : "Save and confirm"}
          </Button>
        ) : null}
        <Button type="text" disabled={pending} onClick={() => router.push(returnTo)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function SidePanel({
  debateId,
  label,
  team,
  speeches,
  onChange,
  scores,
  total,
  winner,
  fieldErrors,
  side,
}: {
  debateId: string;
  label: string;
  team: BallotTeam;
  speeches: SpeechInput[];
  onChange: React.Dispatch<React.SetStateAction<SpeechInput[]>>;
  scores: ScoreConfig;
  total: number;
  winner: boolean;
  fieldErrors: Record<string, string>;
  side: SideKey;
}) {
  const [speakers, setSpeakers] = React.useState<SpeakerOption[]>(team.speakers);

  React.useEffect(() => {
    setSpeakers(team.speakers);
  }, [team.speakers]);

  const update = (i: number, patch: Partial<SpeechInput>) =>
    // From the latest rows: adding a speaker finishes after more scores may have been typed.
    onChange((rows) => rows.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));

  const usedSpeakers = speeches.map((s) => s.speakerId);

  const handleCreated = (speechIndex: number, created: SpeakerOption) => {
    setSpeakers((prev) => (prev.some((s) => s.id === created.id) ? prev : [...prev, created]));
    update(speechIndex, { speakerId: created.id });
  };

  return (
    <Card
      className={cn(winner && "border-emerald-600!")}
      styles={{ body: { padding: 0 } }}
      title={
        <div className="py-2">
          <div className="text-xs font-medium text-muted-foreground">{label}</div>
          <h2 className="text-base font-semibold whitespace-normal">{team.name}</h2>
        </div>
      }
      extra={
        <span className="text-sm tabular-nums">
          Total <span className="text-lg font-semibold">{total || "—"}</span>
          {winner ? (
            <span className="ml-2 text-xs font-medium text-emerald-700">Winner</span>
          ) : null}
        </span>
      }
    >
      <div className="divide-y">
        {speeches.map((speech, i) => {
          const error = fieldErrors[`${side}.${speech.position}`];
          const duplicate =
            speech.speakerId != null && usedSpeakers.indexOf(speech.speakerId) !== i;
          return (
            <div
              key={speech.position}
              className="grid grid-cols-[32px_minmax(0,1fr)_96px] items-start gap-3 px-4 py-2.5"
            >
              <span className="pt-2 text-sm font-medium tabular-nums text-muted-foreground">
                {speech.position}
              </span>
              <div className="space-y-1">
                <SpeakerSearch
                  debateId={debateId}
                  teamId={team.id}
                  speakers={speakers}
                  value={speech.speakerId}
                  onSelect={(speakerId) => update(i, { speakerId })}
                  onCreated={(created) => handleCreated(i, created)}
                  invalid={Boolean(error)}
                  ariaLabel={`${label} speaker ${speech.position}`}
                />
                {duplicate ? (
                  <Checkbox
                    checked={speech.ghost}
                    onChange={(e) => update(i, { ghost: e.target.checked })}
                  >
                    <span className="text-xs text-muted-foreground">
                      Duplicate speech (iron-person) — not counted on the speaker tab
                    </span>
                  </Checkbox>
                ) : null}
                {error ? <p className="text-xs text-destructive">{error}</p> : null}
              </div>
              <Input
                type="number"
                inputMode="decimal"
                min={scores.min}
                max={scores.max}
                step={scores.step}
                value={speech.score ?? ""}
                onChange={(e) =>
                  update(i, { score: e.target.value === "" ? null : Number(e.target.value) })
                }
                status={error ? "error" : undefined}
                className="w-full"
                aria-label={`${label} score ${speech.position}`}
              />
            </div>
          );
        })}
      </div>
      <p className="border-t px-4 py-1.5 text-[11px] text-muted-foreground">
        Scores {scores.min}–{scores.max} in steps of {scores.step}
      </p>
    </Card>
  );
}

const ADD_SPEAKER = "__add__";

function SpeakerSearch({
  debateId,
  teamId,
  speakers,
  value,
  onSelect,
  onCreated,
  invalid,
  ariaLabel,
}: {
  debateId: string;
  teamId: string;
  speakers: SpeakerOption[];
  value: string | null;
  onSelect: (speakerId: string | null) => void;
  onCreated: (speaker: SpeakerOption) => void;
  invalid?: boolean;
  ariaLabel: string;
}) {
  const { message } = App.useApp();
  const [query, setQuery] = React.useState("");
  const [creating, startCreate] = React.useTransition();

  const name = query.trim().replace(/\s+/g, " ");
  const needle = normalizeName(query);
  const exactMatch = speakers.find((s) => normalizeName(s.name) === needle);

  const options = [
    ...speakers
      .filter((s) => normalizeName(s.name).includes(needle))
      .map((s) => ({ value: s.id, label: s.name })),
    ...(name && !exactMatch
      ? [{ value: ADD_SPEAKER, label: creating ? "Adding…" : `Add “${name}” as new speaker` }]
      : []),
  ];

  const createSpeaker = () =>
    startCreate(async () => {
      try {
        const created = unwrap(await addSpeakerFromBallot({ debateId, teamId, name }));
        onCreated(created);
        message.success(`Added ${created.name}`);
      } catch (err) {
        message.error(err instanceof Error ? err.message : "Failed to add speaker");
      }
    });

  return (
    <Select
      className="w-full"
      aria-label={ariaLabel}
      status={invalid ? "error" : undefined}
      placeholder="Search or add speaker…"
      notFoundContent="Type a name to add a speaker"
      allowClear
      disabled={creating}
      loading={creating}
      showSearch={{ searchValue: query, onSearch: setQuery, filterOption: false }}
      value={value}
      options={options}
      // Keeps the name on screen while a search hides the selected option.
      labelRender={({ value }) => speakers.find((s) => s.id === value)?.name}
      onChange={(next: string | undefined) => {
        if (next === ADD_SPEAKER) createSpeaker();
        else onSelect(next ?? null);
      }}
      onBlur={() => {
        // Tabbing away after typing a full name picks that speaker.
        if (exactMatch && needle) onSelect(exactMatch.id);
      }}
    />
  );
}
