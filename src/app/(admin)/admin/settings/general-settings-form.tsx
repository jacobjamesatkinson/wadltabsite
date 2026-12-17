"use client";

import { App, Button, Card, Checkbox, Input, Select } from "antd";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateCompetitionConfig, updateSiteCompetitionName } from "@/app/actions/competitions";
import { generateAllTeamAccessLinks } from "@/app/actions/teams";
import type { CompetitionConfig, DrawOptions, ScoreConfig } from "@/db/schema";
import { unwrap } from "@/lib/action";

export function GeneralSettingsForm({ competitionName }: { competitionName: string }) {
  const { message } = App.useApp();
  const router = useRouter();
  const [name, setName] = useState(competitionName);
  const [pending, startTransition] = useTransition();

  return (
    <Card className="max-w-lg">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            try {
              unwrap(await updateSiteCompetitionName(name));
              message.success("Competition name saved");
              router.refresh();
            } catch (err) {
              message.error(err instanceof Error ? err.message : "Failed");
            }
          });
        }}
      >
        <div className="space-y-1">
          <label htmlFor="competition-name">Competition name</label>
          <Input
            id="competition-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. WADL Season 2026"
            required
            minLength={2}
          />
          <p className="text-xs text-muted-foreground">
            Shown across admin and public draw surfaces for this site.
          </p>
        </div>
        <Button type="primary" htmlType="submit" disabled={pending || name.trim().length < 2}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </form>
    </Card>
  );
}

export function GenerateAllTeamLinksForm() {
  const { message } = App.useApp();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Card className="max-w-lg" title="Team private URLs">
      <div className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Create a private team portal link for every team that does not already have one. Existing
          links keep working, and any saved before encryption was added are encrypted.
        </p>
        <Button
          type="primary"
          disabled={pending}
          onClick={() => {
            startTransition(async () => {
              try {
                const result = unwrap(await generateAllTeamAccessLinks());
                message.success(
                  result.created === 0
                    ? `All ${result.total} teams already have a private URL`
                    : `Created ${result.created} new link${result.created === 1 ? "" : "s"} (${result.existing} already existed)`
                );
                router.refresh();
              } catch (err) {
                message.error(err instanceof Error ? err.message : "Failed");
              }
            });
          }}
        >
          {pending ? "Generating…" : "Generate all team private URLs"}
        </Button>
      </div>
    </Card>
  );
}

function Field({
  id,
  label,
  children,
  hint,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function CompetitionRulesForm({
  competitionId,
  config,
}: {
  competitionId: string;
  config: CompetitionConfig;
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [scores, setScores] = useState<ScoreConfig>(config.scores);
  const [draw, setDraw] = useState<DrawOptions>(config.draw);
  const [panelSize, setPanelSize] = useState(config.panelSize);

  const setScore = <K extends keyof ScoreConfig>(k: K, v: ScoreConfig[K]) =>
    setScores((s) => ({ ...s, [k]: v }));
  const setDrawOpt = <K extends keyof DrawOptions>(k: K, v: DrawOptions[K]) =>
    setDraw((d) => ({ ...d, [k]: v }));

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (scores.min >= scores.max) {
          message.error("Minimum score must be below the maximum");
          return;
        }
        startTransition(async () => {
          try {
            unwrap(
              await updateCompetitionConfig(competitionId, {
                ...config,
                scores,
                draw,
                panelSize,
                bye: { ...config.bye, countsAsWin: draw.byeCountsAsWin },
              })
            );
            message.success("Rules saved");
            router.refresh();
          } catch (err) {
            message.error(err instanceof Error ? err.message : "Failed");
          }
        });
      }}
    >
      <Card
        role="group"
        title="Ballots &amp; speaker scores"
        aria-label="Ballots &amp; speaker scores"
      >
        <div className="grid gap-4 md:grid-cols-3">
          <Field id="speakers" label="Speakers per team">
            <Input
              id="speakers"
              type="number"
              min={1}
              max={4}
              value={scores.speakersPerTeam}
              onChange={(e) => setScore("speakersPerTeam", Number(e.target.value))}
            />
          </Field>
          <Field id="min" label="Minimum speaker score">
            <Input
              id="min"
              type="number"
              value={scores.min}
              onChange={(e) => setScore("min", Number(e.target.value))}
            />
          </Field>
          <Field id="max" label="Maximum speaker score">
            <Input
              id="max"
              type="number"
              value={scores.max}
              onChange={(e) => setScore("max", Number(e.target.value))}
            />
          </Field>
          <Field id="step" label="Score step" hint="Use 0.5 to allow half points.">
            <Input
              id="step"
              type="number"
              step="0.5"
              min={0.5}
              value={scores.step}
              onChange={(e) => setScore("step", Number(e.target.value))}
            />
          </Field>
          <div className="flex flex-col justify-end gap-2 md:col-span-2">
            <Checkbox
              checked={scores.allowLowPointWin}
              onChange={(e) => setScore("allowLowPointWin", e.target.checked)}
            >
              Allow low-point wins (winner may have the lower total)
            </Checkbox>
            <Checkbox
              checked={scores.allowDraws}
              onChange={(e) => setScore("allowDraws", e.target.checked)}
            >
              Allow draws (tied totals)
            </Checkbox>
          </div>
        </div>
      </Card>

      <Card role="group" title="Default draw rules" aria-label="Default draw rules">
        <div className="grid gap-4 md:grid-cols-2">
          <Field id="type" label="Draw type">
            <Select
              id="type"
              className="w-full"
              value={draw.type}
              onChange={(v) => setDrawOpt("type", v)}
              options={[
                { value: "power_paired", label: "Power-paired" },
                { value: "random", label: "Random" },
                { value: "round_robin", label: "Round-robin" },
                { value: "manual", label: "Manual" },
              ]}
            />
          </Field>
          <Field id="odd" label="Odd bracket resolution">
            <Select
              id="odd"
              className="w-full"
              value={draw.oddBracket}
              onChange={(v) => setDrawOpt("oddBracket", v)}
              options={[
                { value: "pullup_top", label: "Pull up from top" },
                { value: "pullup_bottom", label: "Pull up from bottom" },
                { value: "pullup_middle", label: "Pull up from middle" },
                { value: "pullup_random", label: "Pull up at random" },
                { value: "intermediate", label: "Intermediate brackets" },
                {
                  value: "intermediate_bubble_up_down",
                  label: "Intermediate with bubble-up-bubble-down",
                },
              ]}
            />
          </Field>
          <Field id="pairing" label="Pairing method">
            <Select
              id="pairing"
              className="w-full"
              value={draw.pairingMethod}
              onChange={(v) => setDrawOpt("pairingMethod", v)}
              options={[
                { value: "slide", label: "Slide" },
                { value: "fold", label: "Fold" },
                { value: "adjacent", label: "Adjacent" },
                { value: "random", label: "Random within bracket" },
                { value: "fold_top_adjacent_rest", label: "Fold top, adjacent rest" },
              ]}
            />
          </Field>
          <Field id="restriction" label="Pull-up restriction">
            <Select
              id="restriction"
              className="w-full"
              value={draw.pullupRestriction}
              onChange={(v) => setDrawOpt("pullupRestriction", v)}
              options={[
                { value: "none", label: "None" },
                { value: "least_to_date", label: "Fewest pull-ups to date" },
                { value: "lowest_ds_wins", label: "Lowest draw strength (wins)" },
                { value: "lowest_ds_speaks", label: "Lowest draw strength (speaks)" },
              ]}
            />
          </Field>
          <Field id="conflict" label="Conflict avoidance">
            <Select
              id="conflict"
              className="w-full"
              value={draw.conflictAvoidance}
              onChange={(v) => setDrawOpt("conflictAvoidance", v)}
              options={[
                { value: "one_up_one_down", label: "One-up-one-down" },
                { value: "off", label: "Off" },
              ]}
            />
          </Field>
          <Field id="sides" label="Side allocation">
            <Select
              id="sides"
              className="w-full"
              value={draw.sideAllocation}
              onChange={(v) => setDrawOpt("sideAllocation", v)}
              options={[
                { value: "balance", label: "Balance affirmative/negative history" },
                { value: "random", label: "Random" },
              ]}
            />
          </Field>
          <div className="flex flex-wrap gap-6 md:col-span-2">
            <Checkbox
              checked={draw.avoidHistory}
              onChange={(e) => setDrawOpt("avoidHistory", e.target.checked)}
            >
              Avoid rematches
            </Checkbox>
            <Checkbox
              checked={draw.avoidSameInstitution}
              onChange={(e) => setDrawOpt("avoidSameInstitution", e.target.checked)}
            >
              Avoid same-school debates
            </Checkbox>
            <Checkbox
              checked={draw.byeCountsAsWin}
              onChange={(e) => setDrawOpt("byeCountsAsWin", e.target.checked)}
            >
              Byes count as wins
            </Checkbox>
          </div>
        </div>
      </Card>

      <Card role="group" title="Adjudication" aria-label="Adjudication">
        <div className="grid gap-4 md:grid-cols-3">
          <Field
            id="panel"
            label="Adjudicators per room"
            hint="Auto-allocation fills this many seats per debate."
          >
            <Input
              id="panel"
              type="number"
              min={1}
              max={5}
              value={panelSize}
              onChange={(e) => setPanelSize(Number(e.target.value))}
            />
          </Field>
        </div>
      </Card>

      <Button type="primary" htmlType="submit" disabled={pending}>
        {pending ? "Saving…" : "Save rules"}
      </Button>
    </form>
  );
}
