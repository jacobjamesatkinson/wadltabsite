"use client";

import {
  ClockCircleOutlined,
  CloseOutlined,
  EnvironmentOutlined,
  SearchOutlined,
  TrophyOutlined,
} from "@ant-design/icons";
import { Button, Collapse, Drawer, Input, Segmented, Select } from "antd";
import * as React from "react";
import { DivisionChip } from "@/components/division-chip";
import { PersonAvatar } from "@/components/person-avatar";
import { TeamWithLogo } from "@/components/team-with-logo";
import type {
  AllocationAdjudicator,
  AllocationCell,
  AllocationData,
  AllocationVenue,
} from "@/lib/adjudicators/load";
import { ADJ_ROLES, ROLE_LABELS, type AdjRole } from "@/lib/adjudicators/roles";
import {
  checkChanges,
  compareFit,
  describeIssue,
  findIssues,
  fitFor,
  placeAdjudicator,
  roomRankOf,
  roomRanks,
  timeOf,
  type Fit,
  type PanelChange,
} from "@/lib/adjudicators/rules";
import { cn } from "@/lib/utils";

/** What the drawer is choosing for. Several debates are always in different timeslots. */
export type DrawerTarget = {
  debateIds: string[];
  role: AdjRole;
  /** The person being replaced, when a seat was clicked. */
  replace?: string;
};

type Available = Fit & { changes: PanelChange[] };
type Other = {
  adj: AllocationAdjudicator;
  reason: string;
  changes: PanelChange[];
  /** What picking them does, or null when they cannot be picked. */
  outcome: string | null;
};

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function AdjudicatorDrawer({
  target,
  data,
  venue,
  canOverride,
  onTarget,
  onClose,
  onApply,
  onRemove,
  onRole,
}: {
  target: DrawerTarget | null;
  data: AllocationData;
  venue: AllocationVenue;
  canOverride: boolean;
  onTarget: (target: DrawerTarget) => void;
  onClose: () => void;
  onApply: (changes: PanelChange[]) => void;
  onRemove: (debateId: string, adjudicatorId: string) => void;
  onRole: (debateId: string, adjudicatorId: string, role: AdjRole) => void;
}) {
  const [query, setQuery] = React.useState("");
  const targetKey = target?.debateIds.join();
  React.useEffect(() => setQuery(""), [targetKey]);

  const cells = React.useMemo(
    () =>
      (target?.debateIds ?? []).flatMap((id) => venue.cells.find((c) => c.debateId === id) ?? []),
    [target?.debateIds, venue.cells]
  );
  const single = cells.length === 1 ? cells[0]! : null;
  const role = target?.role ?? "chair";
  const replaced = single
    ? single.seats.find((s) =>
        target?.replace ? s.adjudicatorId === target.replace : role === "chair" && s.role === "chair"
      )
    : undefined;

  const { available, others } = React.useMemo(() => {
    const available: Available[] = [];
    const others: Other[] = [];
    if (cells.length === 0) return { available, others };

    const q = query.trim().toLowerCase();
    const ids = new Set(cells.map((c) => c.debateId));
    for (const adj of data.adjudicators) {
      if (q && !adj.name.toLowerCase().includes(q)) continue;
      const seated = cells.filter((c) => c.seats.some((s) => s.adjudicatorId === adj.id));
      if (single && seated.length > 0) continue; // Listed at the top instead.

      const changes = placeAdjudicator(
        data,
        adj.id,
        cells.map((c) => ({ debateId: c.debateId, role, replace: target?.replace }))
      );
      const issues = cells.flatMap((cell) =>
        findIssues(adj, cell).map((issue) => ({ cell, issue }))
      );
      if (issues.length === 0) {
        const fit = fitFor(adj, venue, ids);
        available.push({ ...fit, changes });
        continue;
      }
      const { error, warnings } = checkChanges(data, changes);
      const moving = issues.some(({ issue }) => issue.kind === "clash");
      let outcome: string | null = null;
      if (!error && warnings.length > 0) outcome = canOverride ? "Place anyway" : null;
      else if (!error && moving) outcome = replaced ? "Swap" : "Move";
      others.push({
        adj,
        changes,
        outcome,
        reason: [
          ...new Set(
            issues.map(({ cell, issue }) =>
              describeIssue(issue, cell, timeOf(data, cell.timeslotId))
            )
          ),
        ]
          .map((text) => capital(text.replace(/^is /, "")))
          .join(". "),
      });
    }
    available.sort(compareFit);
    const rank = (o: Other) => ["Swap", "Move", "Place anyway"].indexOf(o.outcome ?? "") >>> 0;
    others.sort((a, b) => rank(a) - rank(b) || a.adj.name.localeCompare(b.adj.name));
    return { available, others };
  }, [cells, data, venue, query, role, target?.replace, single, replaced, canOverride]);

  // 1-9 pick the matching row, unless the person is typing.
  const latest = React.useRef({ available, onApply });
  React.useEffect(() => {
    latest.current = { available, onApply };
  });
  const open = target !== null && cells.length > 0;
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, [role=combobox], [role=dialog] .ant-modal")) return;
      if (e.metaKey || e.ctrlKey || e.altKey || !/^[1-9]$/.test(e.key)) return;
      const item = latest.current.available[Number(e.key) - 1];
      if (item) latest.current.onApply(item.changes);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      mask={false}
      size={440}
      destroyOnHidden
      closable={{ placement: "end", "aria-label": "Close" }}
      title={
        single ? (
          <span className="block min-w-0">
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xl leading-7 font-bold">
              <TeamWithLogo
                logo={single.affirmativeLogo}
                reserve={Boolean(single.affirmativeLogo || single.negativeLogo)}
              >
                {single.affirmative ?? "No team"}
              </TeamWithLogo>
              <span className="font-normal text-muted-foreground">v</span>
              <TeamWithLogo
                logo={single.negativeLogo}
                reserve={Boolean(single.affirmativeLogo || single.negativeLogo)}
              >
                {single.negative ?? "No team"}
              </TeamWithLogo>
            </span>
            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-normal text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <EnvironmentOutlined aria-hidden />
                Room {single.roomLabel}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ClockCircleOutlined aria-hidden />
                {timeOf(data, single.timeslotId)}
              </span>
            </span>
            <DebateDetails cell={single} roomRank={roomRankOf(single, roomRanks(venue.cells))} />
          </span>
        ) : (
          <span className="text-lg font-bold">{cells.length} debates</span>
        )
      }
      styles={{
        wrapper: { maxWidth: "100vw" },
        header: { alignItems: "flex-start" },
        body: { padding: 0 },
      }}
    >
      {single ? (
        <Section title="On this panel">
          {single.seats.length === 0 ? (
            <p className="m-0 text-sm text-muted-foreground">Nobody yet</p>
          ) : (
            <ul className="m-0 list-none space-y-1.5 p-0">
              {single.seats.map((seat) => {
                const adj = data.adjudicators.find((a) => a.id === seat.adjudicatorId);
                return (
                  <li key={seat.adjudicatorId} className="flex items-center gap-2.5">
                    <PersonAvatar name={seat.name} photoUrl={adj?.photoUrl} size={32} />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{seat.name}</span>
                    <Select
                      size="small"
                      className="w-28"
                      aria-label={`Role of ${seat.name}`}
                      value={seat.role}
                      options={ADJ_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
                      onChange={(r) => onRole(single.debateId, seat.adjudicatorId, r)}
                    />
                    <Button
                      type="text"
                      size="small"
                      icon={<CloseOutlined />}
                      aria-label={`Remove ${seat.name}`}
                      title={`Remove ${seat.name}`}
                      onClick={() => onRemove(single.debateId, seat.adjudicatorId)}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      ) : null}

      <Section
        title={
          replaced
            ? "Modify panel"
            : `${single ? "Add" : "Choose"} a ${ROLE_LABELS[role].toLowerCase()}`
        }
      >
        <Segmented
          block
          aria-label="Role to add"
          value={role}
          options={ADJ_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
          onChange={(r) => target && onTarget({ debateIds: target.debateIds, role: r })}
        />
        <Input
          allowClear
          className="mt-2!"
          prefix={<SearchOutlined />}
          placeholder="Find by name"
          aria-label="Find an adjudicator by name"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onPressEnter={() => available[0] && onApply(available[0].changes)}
        />
      </Section>

      <section aria-label="Available" className="px-2 pt-3">
        <div className="px-2 pb-1">
          <h3 className="m-0 flex justify-between text-sm font-semibold">
            {single
              ? `Available at ${timeOf(data, single.timeslotId)}`
              : `Available for all ${cells.length}`}
            <span className="text-xs font-normal text-muted-foreground">Rating</span>
          </h3>
        </div>
        {available.length === 0 ? (
          <p className="m-0 px-2 py-3 text-sm text-muted-foreground">
            {query ? `Nobody available matches “${query}”.` : "Nobody is available."}
          </p>
        ) : null}
        {available.map((item, i) => (
          <PersonRow
            key={item.adj.id}
            adj={item.adj}
            position={i + 1}
            onPick={() => onApply(item.changes)}
          />
        ))}
      </section>

      {others.length > 0 ? (
        <Collapse
          ghost
          className="mt-2! border-t! border-border! rounded-none!"
          // Open when it holds the only matches, or there is nobody else to choose.
          key={available.length === 0 ? "open" : "closed"}
          defaultActiveKey={available.length === 0 ? ["others"] : []}
          styles={{ body: { padding: "0 8px 12px" } }}
          items={[
            {
              key: "others",
              label: <span className="font-semibold">Everyone else ({others.length})</span>,
              children: others.map((item) => (
                <PersonRow
                  key={item.adj.id}
                  adj={item.adj}
                  reason={item.reason}
                  outcome={item.outcome ?? "Can't be placed"}
                  onPick={item.outcome ? () => onApply(item.changes) : undefined}
                />
              )),
            },
          ]}
        />
      ) : null}
    </Drawer>
  );
}

function DebateDetails({ cell, roomRank }: { cell: AllocationCell; roomRank: number | null }) {
  if (!cell.division && roomRank == null) return null;
  return (
    <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-normal">
      {cell.division ? (
        <DivisionChip
          name={cell.division}
          color={cell.divisionChipColor}
          className="px-2! py-0.5! text-sm! leading-5!"
        />
      ) : null}
      {roomRank == null ? null : (
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <TrophyOutlined aria-hidden />
          Room rk {roomRank}
        </span>
      )}
    </span>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="border-b px-4 py-3">
      <h3 className="m-0 mb-2 text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function PersonRow({
  adj,
  position,
  reason,
  outcome,
  onPick,
}: {
  adj: AllocationAdjudicator;
  position?: number;
  reason?: string;
  outcome?: string;
  /** Missing when they cannot be picked. */
  onPick?: () => void;
}) {
  return (
    <button
      type="button"
      disabled={!onPick}
      onClick={onPick}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left",
        onPick ? "cursor-pointer hover:bg-accent" : "cursor-not-allowed"
      )}
    >
      {position ? (
        <span className="w-5 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
          {position}
        </span>
      ) : null}
      <PersonAvatar name={adj.name} photoUrl={adj.photoUrl} size={32} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm leading-5 font-semibold">{adj.name}</span>
        {reason ? (
          <span className="block text-xs leading-4 text-muted-foreground">{reason}</span>
        ) : null}
      </span>
      {outcome ? (
        <span className={cn("shrink-0 text-xs font-medium", !onPick && "text-muted-foreground")}>
          {outcome}
        </span>
      ) : (
        <span
          className={cn(
            "shrink-0 tabular-nums",
            adj.rating === null ? "text-xs text-muted-foreground" : "text-base font-semibold"
          )}
        >
          {adj.rating ?? "Unrated"}
        </span>
      )}
    </button>
  );
}
