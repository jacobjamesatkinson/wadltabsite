"use client";

import { App, Button, Input, Select } from "antd";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import {
  CloseOutlined,
  DeleteOutlined,
  HolderOutlined,
  PlusOutlined,
  SwapOutlined,
} from "@ant-design/icons";
import {
  addDebate,
  giveBye,
  placeTeam,
  placeTeamOnBye,
  removeBye,
  removeDebate,
  setDebateRoom,
  swapSides,
  unplaceTeam,
} from "@/app/actions/draws";
import { ByeChip } from "@/components/bye-chip";
import { ByeComment } from "@/components/bye-comment";
import { DivisionChip } from "@/components/division-chip";
import { unwrap } from "@/lib/action";
import { panelNames } from "@/lib/adjudicators/roles";
import type { DrawView, DrawViewBye, DrawViewDebate, DrawViewTeam } from "@/lib/draw/view";
import { cn } from "@/lib/utils";
import { DrawFlags } from "./draw-flags";

type DragPayload = { teamId: string };

function compatible(team: DrawViewTeam, debate: DrawViewDebate | DrawViewBye) {
  return (
    (!debate.venueId || team.venueId === debate.venueId) &&
    (!debate.timeslotId || team.timeslotId === debate.timeslotId) &&
    (!debate.divisionId || team.divisionId === debate.divisionId)
  );
}

function TeamChip({
  team,
  logo,
  onRemove,
  selected,
  onSelect,
  draggable = true,
  dense = false,
}: {
  team: DrawViewTeam;
  logo?: string;
  onRemove?: () => void;
  selected?: boolean;
  onSelect?: () => void;
  draggable?: boolean;
  dense?: boolean;
}) {
  return (
    <div
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData(
          "application/json",
          JSON.stringify({ teamId: team.id } satisfies DragPayload)
        );
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={onSelect}
      className={cn(
        "group flex min-w-0 cursor-grab items-center gap-1.5 rounded bg-muted px-2 text-sm active:cursor-grabbing",
        dense ? "h-8" : "h-9",
        selected && "outline-2 outline-foreground",
        onSelect && "cursor-pointer"
      )}
      title={team.institutionName ?? undefined}
    >
      <HolderOutlined className="text-muted-foreground" />
      {logo ? (
        <Image
          src={logo}
          alt=""
          width={20}
          height={20}
          unoptimized
          draggable={false}
          className="size-5 shrink-0 object-contain"
        />
      ) : null}
      <span className="truncate font-medium">{team.name}</span>
      <span className="ml-auto shrink-0 text-xs tabular-nums text-muted-foreground">
        {team.wins}–{team.losses}
      </span>
      {onRemove ? (
        <Button
          type="text"
          size="small"
          icon={<CloseOutlined />}
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
          aria-label={`Remove ${team.name}`}
        />
      ) : null}
    </div>
  );
}

function Slot({
  team,
  logo,
  selectedTeam,
  eligible,
  onSelect,
  onDrop,
  onRemove,
}: {
  team: DrawViewTeam | null;
  logo?: string;
  /** The team picked by clicking, waiting for a place. */
  selectedTeam: DrawViewTeam | null;
  /** Whether the selected team may go here. */
  eligible: boolean;
  onSelect: (teamId: string | null) => void;
  onDrop: (teamId: string) => void;
  onRemove: () => void;
}) {
  const [over, setOver] = React.useState(false);
  const active = selectedTeam !== null;
  const isSelected = active && selectedTeam.id === team?.id;
  return (
    <div
      onDragOver={(e) => {
        if (!eligible) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        try {
          const payload = JSON.parse(e.dataTransfer.getData("application/json")) as DragPayload;
          if (payload.teamId) onDrop(payload.teamId);
        } catch {
          /* ignore */
        }
      }}
      className={cn(
        "min-w-0 transition-colors",
        over && eligible && "bg-primary",
        active && !eligible && "opacity-40"
      )}
    >
      {team ? (
        <TeamChip
          team={team}
          logo={logo}
          onRemove={onRemove}
          selected={isSelected}
          onSelect={() => {
            if (isSelected) onSelect(null);
            else if (active && eligible) onDrop(selectedTeam.id);
            else onSelect(team.id);
          }}
        />
      ) : (
        <Button
          block
          type="dashed"
          onClick={() => {
            if (active && eligible) onDrop(selectedTeam.id);
          }}
          className={cn(
            "h-9! px-1! text-xs!",
            active && eligible && "bg-primary! text-foreground!"
          )}
        >
          {active && eligible ? "Place here" : "Drop a team here"}
        </Button>
      )}
    </div>
  );
}

export function MatchupsEditor({
  view,
  logos,
}: {
  view: DrawView;
  /** Logo address by institution ID. */
  logos: Record<string, string>;
}) {
  const { message, modal } = App.useApp();
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [selectedTeamId, setSelectedTeamId] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState("");
  const [addingFor, setAddingFor] = React.useState<string | null>(null);
  const [addingDivision, setAddingDivision] = React.useState<string>();

  const teamMap = React.useMemo(() => new Map(view.teams.map((t) => [t.id, t])), [view.teams]);
  const selectedTeam = selectedTeamId ? (teamMap.get(selectedTeamId) ?? null) : null;

  const run = (fn: () => Promise<unknown>, success?: string) =>
    startTransition(async () => {
      try {
        const result = unwrap(await fn()) as {
          displacedTeamId?: string | null;
          byeTeamId?: string | null;
        } | void;
        if (success) message.success(success);
        if (result && "displacedTeamId" in result && result.displacedTeamId) {
          const displaced = teamMap.get(result.displacedTeamId);
          if (displaced) message.info(`${displaced.name} moved to unallocated teams`);
        }
        if (result && "byeTeamId" in result && result.byeTeamId) {
          const onBye = teamMap.get(result.byeTeamId);
          if (onBye) message.info(`${onBye.name} now has the bye`);
        }
        setSelectedTeamId(null);
        router.refresh();
      } catch (err) {
        message.error(err instanceof Error ? err.message : "Failed");
      }
    });

  const place = (debateId: string, side: "affirmative" | "negative", teamId: string) =>
    run(() => placeTeam({ debateId, side, teamId }));

  const logoFor = (team: DrawViewTeam | null) =>
    team?.institutionId ? logos[team.institutionId] : undefined;

  const unallocated = view.unallocated.filter((t) =>
    query.trim() ? t.name.toLowerCase().includes(query.trim().toLowerCase()) : true
  );

  const venueName = new Map(view.venues.map((v) => [v.id, v.name]));
  const slotLabel = new Map(view.timeslots.map((t) => [t.id, t.label]));
  const divisionName = new Map(view.divisions.map((d) => [d.id, d.name]));

  // Tray grouped by venue / timeslot / division so the admin sees where each team belongs.
  const trayGroups = new Map<string, { label: string; teams: DrawViewTeam[] }>();
  for (const t of unallocated) {
    const label = [
      t.venueId ? venueName.get(t.venueId) : "No venue",
      t.timeslotId ? slotLabel.get(t.timeslotId) : "No timeslot",
      t.divisionId ? divisionName.get(t.divisionId) : "No division",
    ].join(", ");
    const g = trayGroups.get(label) ?? { label, teams: [] };
    g.teams.push(t);
    trayGroups.set(label, g);
  }

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_260px]",
        pending && "pointer-events-none opacity-70"
      )}
    >
      <div className="space-y-8">
        {view.groups.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No rooms yet. Add one from a venue below or create the draw again.
          </p>
        ) : null}

        {view.groups.map((group) => {
          const venue = view.venues.find((v) => v.id === group.venueId);
          const usedRooms = new Set(group.debates.map((d) => d.roomId).filter(Boolean));
          const count = group.debates.length + group.byes.length;
          const divisionsInGroup = [
            ...new Set(
              [...group.debates, ...group.byes].map((d) => d.divisionId).filter(Boolean)
            ),
          ] as string[];
          return (
            <section key={group.key} className="space-y-2">
              <h2 className="flex items-baseline gap-2 text-base font-semibold">
                {group.venueName}
                <span className="font-normal text-muted-foreground">{group.timeslotLabel}</span>
                <span className="ml-auto text-xs font-normal text-muted-foreground">
                  {count} debate{count === 1 ? "" : "s"}
                </span>
              </h2>

              <div className="overflow-x-auto rounded-lg bg-white p-2">
                <div className="min-w-[860px]">
                  <div className="grid grid-cols-[84px_40px_90px_minmax(0,1fr)_32px_minmax(0,1fr)_110px_90px_32px] items-center gap-2 px-2 pt-2.5 pb-1 text-xs font-bold">
                    <span>Room</span>
                    <span className="text-right">Brkt</span>
                    <span>Division</span>
                    <span>Affirmative</span>
                    <span />
                    <span>Negative</span>
                    <span>Adjudicator</span>
                    <span>Comment</span>
                    <span />
                  </div>
                  {group.debates.map((d) => {
                    const eligible = selectedTeam ? compatible(selectedTeam, d) : true;
                    return (
                      <div
                        key={d.id}
                        className="grid grid-cols-[84px_40px_90px_minmax(0,1fr)_32px_minmax(0,1fr)_110px_90px_32px] items-center gap-2 px-2 py-1"
                      >
                        <Select
                          size="small"
                          className="w-full"
                          status={d.roomId ? undefined : "warning"}
                          value={d.roomId ?? ""}
                          onChange={(roomId) =>
                            run(() => setDebateRoom({ debateId: d.id, roomId: roomId || null }))
                          }
                          popupMatchSelectWidth={false}
                          aria-label="Room"
                          options={[
                            { value: "", label: "No room" },
                            ...(venue?.rooms ?? []).map((r) => ({
                              value: r.id,
                              label: r.identifier,
                              disabled: usedRooms.has(r.id) && r.id !== d.roomId,
                            })),
                          ]}
                        />
                        <span className="text-right text-xs tabular-nums text-muted-foreground">
                          {d.bracket ?? "—"}
                        </span>
                        <div className="min-w-0 overflow-hidden">
                          <DivisionChip name={d.divisionName} color={d.divisionChipColor} />
                        </div>
                        <Slot
                          team={d.affirmative}
                          logo={logoFor(d.affirmative)}
                          selectedTeam={selectedTeam}
                          eligible={eligible}
                          onSelect={setSelectedTeamId}
                          onDrop={(teamId) => place(d.id, "affirmative", teamId)}
                          onRemove={() =>
                            run(() => unplaceTeam({ debateId: d.id, side: "affirmative" }))
                          }
                        />
                        <Button
                          type="text"
                          icon={<SwapOutlined />}
                          onClick={() => run(() => swapSides(d.id))}
                          title="Swap sides"
                          aria-label="Swap sides"
                        />
                        <Slot
                          team={d.negative}
                          logo={logoFor(d.negative)}
                          selectedTeam={selectedTeam}
                          eligible={eligible}
                          onSelect={setSelectedTeamId}
                          onDrop={(teamId) => place(d.id, "negative", teamId)}
                          onRemove={() =>
                            run(() => unplaceTeam({ debateId: d.id, side: "negative" }))
                          }
                        />
                        <span
                          className={cn(
                            "min-w-0 text-xs",
                            d.adjudicators.length === 0 && "text-muted-foreground"
                          )}
                        >
                          <Link
                            href={`/admin/debates/${d.id}`}
                            title="Open this debate's record"
                            className="plain-link"
                          >
                            {panelNames(d.adjudicators) || "Unallocated"}
                          </Link>
                        </span>
                        <div className="min-w-0 overflow-hidden">
                          <DrawFlags flags={d.flags} />
                        </div>
                        <Button
                          type="text"
                          icon={<DeleteOutlined />}
                          onClick={() => {
                            const remove = () => run(() => removeDebate(d.id), "Room removed");
                            if (!d.affirmative && !d.negative) return remove();
                            modal.confirm({
                              title: "Remove this room?",
                              content: "Its teams return to the tray.",
                              okText: "Remove",
                              okButtonProps: { color: "default", variant: "solid" },
                              onOk: remove,
                            });
                          }}
                          title="Remove room"
                          aria-label="Remove room"
                        />
                      </div>
                    );
                  })}

                  {group.byes.map((b) => (
                    <div
                      key={b.id}
                      className="grid grid-cols-[84px_40px_90px_minmax(0,1fr)_32px_minmax(0,1fr)_110px_90px_32px] items-center gap-2 px-2 py-1"
                    >
                      <span />
                      <span />
                      <div className="min-w-0 overflow-hidden">
                        <DivisionChip name={b.divisionName} color={b.divisionChipColor} />
                      </div>
                      <Slot
                        team={b.team}
                        logo={logoFor(b.team)}
                        selectedTeam={selectedTeam}
                        eligible={selectedTeam ? compatible(selectedTeam, b) : true}
                        onSelect={setSelectedTeamId}
                        onDrop={(teamId) => run(() => placeTeamOnBye({ byeId: b.id, teamId }))}
                        onRemove={() => run(() => removeBye(b.id), "Bye removed")}
                      />
                      <span />
                      <span className="px-2">
                        <ByeChip />
                      </span>
                      <span />
                      <span className="text-xs">
                        <ByeComment team={b.team.name} round={view.round.name} />
                      </span>
                      <span />
                    </div>
                  ))}

                  <div className="flex items-center gap-2 px-2 pt-1 pb-2">
                    {addingFor === group.key ? (
                      <>
                        <Select
                          size="small"
                          className="w-48"
                          value={addingDivision}
                          onChange={setAddingDivision}
                          aria-label="Division for new room"
                          options={view.divisions.map((dv) => ({ value: dv.id, label: dv.name }))}
                        />
                        <Button
                          type="primary"
                          size="small"
                          onClick={() => {
                            if (!addingDivision) return;
                            run(
                              () =>
                                addDebate({
                                  roundId: view.round.id,
                                  venueId: group.venueId,
                                  timeslotId: group.timeslotId,
                                  divisionId: addingDivision,
                                }),
                              "Room added"
                            );
                            setAddingFor(null);
                          }}
                        >
                          Add
                        </Button>
                        <Button size="small" onClick={() => setAddingFor(null)}>
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="small"
                        icon={<PlusOutlined />}
                        onClick={() => {
                          setAddingDivision(divisionsInGroup[0] ?? view.divisions[0]?.id);
                          setAddingFor(group.key);
                        }}
                      >
                        Add room
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </section>
          );
        })}

      </div>

      <aside className="xl:sticky xl:top-16 xl:self-start">
        <div className="rounded-lg bg-white">
          <div className="space-y-2 p-3">
            <div className="flex items-baseline justify-between">
              <h2 className="text-base font-semibold">Unallocated teams</h2>
              <span className="text-xs tabular-nums text-muted-foreground">
                {view.unallocated.length}
              </span>
            </div>
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search teams…"
              aria-label="Search teams"
              allowClear
            />
            <p className="text-xs text-muted-foreground">
              Drag a team onto a debate or a bye, or click a team and then click where it should go.
              A team swapped out of a bye trades places with the team it replaces.
            </p>
          </div>
          <div className="max-h-[70vh] space-y-3 overflow-y-auto p-3">
            {trayGroups.size === 0 ? (
              <p className="text-sm text-muted-foreground">
                {view.unallocated.length === 0
                  ? "Every available team is placed."
                  : "No teams match your search."}
              </p>
            ) : null}
            {[...trayGroups.values()].map((g) => (
              <div key={g.label} className="space-y-1">
                <p className="text-xs font-bold">
                  {g.label}
                </p>
                {g.teams.map((t) => (
                  <div key={t.id} className="flex items-center gap-1">
                    <div className="min-w-0 flex-1">
                      <TeamChip
                        team={t}
                        logo={logoFor(t)}
                        dense
                        selected={selectedTeamId === t.id}
                        onSelect={() => setSelectedTeamId((cur) => (cur === t.id ? null : t.id))}
                      />
                    </div>
                    <Button
                      size="small"
                      onClick={() =>
                        run(() => giveBye({ roundId: view.round.id, teamId: t.id }), "Bye given")
                      }
                      title="Give this team a bye"
                      aria-label={`Give ${t.name} a bye`}
                    >
                      Bye
                    </Button>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
