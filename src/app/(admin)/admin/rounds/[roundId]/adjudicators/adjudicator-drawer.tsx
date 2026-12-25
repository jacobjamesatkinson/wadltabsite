"use client";

import { CloseOutlined, SearchOutlined } from "@ant-design/icons";
import { Button, Collapse, Drawer, Input, Segmented, Select } from "antd";
import * as React from "react";
import { PersonAvatar } from "@/components/person-avatar";
import type {
  AllocationAdjudicator,
  AllocationCell,
  AllocationData,
  AllocationVenue,
} from "@/lib/adjudicators/load";
import { ADJ_ROLES, ROLE_LABELS, type AdjRole, panelNames } from "@/lib/adjudicators/roles";
import {
  checkChanges,
  compareFit,
  describeIssue,
  findIssues,
  fitFor,
  placeAdjudicator,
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

type Available = Fit & { reason: string; changes: PanelChange[] };
type Other = {
  adj: AllocationAdjudicator;
  reason: string;
  changes: PanelChange[];
  /** What picking them does, or null when they cannot be picked. */
  outcome: string | null;
};

const list = new Intl.ListFormat("en-AU", { type: "conjunction" });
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
        available.push({ ...fit, reason: fitReason(fit, data, venue), changes });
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
            <span className="block text-lg leading-6 font-bold">
              Room {single.roomLabel}, {timeOf(data, single.timeslotId)}
            </span>
            <span className="block text-sm font-normal">
              {single.affirmative ?? "No team"} v {single.negative ?? "No team"}
            </span>
            <DebateDetails cell={single} />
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
      <Section title={single ? "On this panel" : "Changing"}>
        {single ? (
          single.seats.length === 0 ? (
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
          )
        ) : (
          <ul className="m-0 list-none space-y-1 p-0 text-sm">
            {cells.map((c) => (
              <li key={c.debateId}>
                <span className="font-medium">
                  {timeOf(data, c.timeslotId)}, room {c.roomLabel}
                </span>
                <span className="block text-[13px] text-muted-foreground">
                  {c.affirmative ?? "No team"} v {c.negative ?? "No team"}
                  {c.seats.length > 0 ? `, now ${panelNames(c.seats)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section
        title={
          replaced
            ? `Replace ${replaced.name}`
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
              : `Available for all ${cells.length}`}{" "}
            ({available.length})
            <span className="text-xs font-normal text-muted-foreground">Rating</span>
          </h3>
          <p className="m-0 text-xs text-muted-foreground">
            Best fit first: already here that day, then highest rated.
          </p>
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
            reason={item.reason}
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

/** "Also here at 6:15 pm. 2 debates elsewhere this round". */
function fitReason(fit: Fit, data: AllocationData, venue: AllocationVenue): string {
  const times = (ids: string[]) =>
    list.format(
      data.timeslots.filter((t) => ids.includes(t.id)).map((t) => timeOf(data, t.id))
    );
  const venueSlots = new Set(venue.cells.map((c) => c.timeslotId).filter(Boolean)).size;
  const parts: string[] = [];
  if (fit.here.length > 0) {
    parts.push(`Also here at ${times(fit.here.map((p) => p.timeslotId))}`);
  } else {
    const free =
      fit.openSlots.length === venueSlots ? "all night" : `at ${times(fit.openSlots)} only`;
    parts.push(
      fit.adj.answeredVenueIds.includes(venue.id)
        ? `Said they're free ${free}`
        : `No reply yet, assumed free ${free}`
    );
  }
  const elsewhere = fit.adj.placements.filter((p) => p.venueId !== venue.id).length;
  if (elsewhere > 0) {
    parts.push(`${elsewhere} debate${elsewhere === 1 ? "" : "s"} on other days this round`);
  }
  return parts.join(". ");
}

function DebateDetails({ cell }: { cell: AllocationCell }) {
  const details = [
    cell.division,
    cell.strength === null ? "no team scores yet" : `team average ${cell.strength.toFixed(1)}`,
  ].filter(Boolean);
  return (
    <span className="block text-[13px] font-normal text-muted-foreground">
      {capital(details.join(", "))}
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
  reason: string;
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
        <span className="block text-xs leading-4 text-muted-foreground">{reason}</span>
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
