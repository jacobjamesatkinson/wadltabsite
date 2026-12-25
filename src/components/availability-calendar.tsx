"use client";

import { LeftOutlined, RightOutlined } from "@ant-design/icons";
import { App, Button, Checkbox } from "antd";
import * as React from "react";
import { setAdjudicatorAvailability } from "@/app/actions/availability";
import { unwrap } from "@/lib/action";
import type { Night } from "@/lib/adjudicators/nights";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Noon, so daylight saving never moves a date. */
const parse = (date: string) => new Date(`${date}T12:00:00`);

/** Monday to Friday of every week that touches the month. Debates are never on weekends. */
function monthWeeks(month: string): Date[][] {
  const [year, m] = month.split("-").map(Number) as [number, number];
  const first = new Date(year, m - 1, 1, 12);
  const monday = new Date(year, m - 1, 1 - ((first.getDay() + 6) % 7), 12);
  const weeks: Date[][] = [];
  for (let w = new Date(monday); w <= new Date(year, m, 0, 12); w.setDate(w.getDate() + 7)) {
    const days = WEEKDAYS.map(
      (_, i) => new Date(w.getFullYear(), w.getMonth(), w.getDate() + i, 12)
    );
    if (days.some((d) => d.getMonth() === m - 1)) weeks.push(days);
  }
  return weeks;
}

function summary(night: Night): { text: string; className: string } {
  const free = night.slots.filter((s) => s.available);
  if (!night.answered) return { text: "No answer yet", className: "bg-white" };
  if (free.length === night.slots.length) {
    return { text: "Free", className: "bg-success-tint text-success" };
  }
  if (free.length === 0) return { text: "Not free", className: "bg-subtle text-muted-foreground" };
  return {
    text: `Free ${free.map((s) => s.time.replace(/\s?[ap]m$/i, "")).join(", ")}`,
    className: "bg-warning-tint text-warning",
  };
}

export function AvailabilityCalendar({
  adjudicatorId,
  nights: saved,
  undatedRounds,
  today,
  own,
}: {
  adjudicatorId: string;
  nights: Night[];
  undatedRounds: string[];
  /** YYYY-MM-DD, from the server so both renders agree. */
  today: string;
  /** The person using it is the adjudicator. */
  own: boolean;
}) {
  const { message } = App.useApp();
  const [, startTransition] = React.useTransition();
  const panel = React.useRef<HTMLElement>(null);
  const [nights, answer] = React.useOptimistic(
    saved,
    (current, next: { key: string; slotIds: string[]; available: boolean }) =>
      current.map((n) =>
        n.key !== next.key
          ? n
          : {
              ...n,
              answered: true,
              slots: n.slots.map((s) =>
                next.slotIds.includes(s.id) ? { ...s, available: next.available } : s
              ),
            }
      )
  );

  const start = saved.find((n) => n.date >= today) ?? saved[saved.length - 1];
  const [selectedKey, setSelectedKey] = React.useState(start?.key ?? "");
  const [month, setMonth] = React.useState((start?.date ?? today).slice(0, 7));
  const selected = nights.find((n) => n.key === selectedKey);
  const months = [...new Set(nights.map((n) => n.date.slice(0, 7)))].sort();
  const previous = months.filter((m) => m < month).pop();
  const next = months.find((m) => m > month);

  const save = (night: Night, slotIds: string[], available: boolean) =>
    startTransition(async () => {
      answer({ key: night.key, slotIds, available });
      try {
        unwrap(
          await setAdjudicatorAvailability({
            adjudicatorId,
            roundId: night.roundId,
            venueId: night.venueId,
            timeslotIds: slotIds,
            available,
          })
        );
      } catch (err) {
        message.error(err instanceof Error ? err.message : "Could not save");
      }
    });

  if (nights.length === 0) {
    return (
      <p className="m-0 rounded-lg bg-white p-4 text-sm text-muted-foreground">
        No debate nights have dates yet.
      </p>
    );
  }

  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section aria-label="Calendar" className="min-w-0 rounded-lg bg-white p-4">
        <div className="mb-3 flex items-center gap-2">
          <h2 className="m-0 min-w-40 text-base font-semibold">
            {parse(`${month}-01`).toLocaleDateString("en-AU", { month: "long", year: "numeric" })}
          </h2>
          <Button
            icon={<LeftOutlined />}
            aria-label="Previous month with debates"
            disabled={!previous}
            onClick={() => previous && setMonth(previous)}
          />
          <Button
            icon={<RightOutlined />}
            aria-label="Next month with debates"
            disabled={!next}
            onClick={() => next && setMonth(next)}
          />
        </div>
        {/* Phones get a list of the days with debates; wider screens get the whole month. */}
        <div className="space-y-1.5 sm:grid sm:grid-cols-5 sm:gap-1.5 sm:space-y-0">
          {WEEKDAYS.map((d) => (
            <div
              key={d}
              className="hidden px-1.5 text-xs font-semibold text-muted-foreground sm:block"
            >
              {d}
            </div>
          ))}
          {monthWeeks(month)
            .flat()
            .map((day) => {
              const date = iso(day);
              const inMonth = date.startsWith(month);
              const here = nights.filter((n) => n.date === date);
              return (
                <div
                  key={date}
                  className={cn(
                    "rounded-lg bg-muted p-1.5 sm:min-h-[84px]",
                    !inMonth && "opacity-60",
                    here.length === 0 && "max-sm:hidden"
                  )}
                >
                  <span
                    className={cn(
                      "mb-1 inline-block px-0.5 text-xs text-muted-foreground",
                      date === today && "rounded bg-foreground px-1.5 text-white"
                    )}
                  >
                    <span className="sm:hidden">
                      {day.toLocaleDateString("en-AU", { weekday: "long" })}{" "}
                    </span>
                    {day.getDate()}
                  </span>
                  {here.map((n) => {
                    const { text, className } = summary(n);
                    const judging = n.slots.some((s) => s.judgingIn);
                    return (
                      <button
                        key={n.key}
                        type="button"
                        aria-pressed={n.key === selectedKey}
                        onClick={() => {
                          setSelectedKey(n.key);
                          // Below the calendar on narrow screens, so bring it into view.
                          requestAnimationFrame(() =>
                            panel.current?.scrollIntoView({ block: "nearest" })
                          );
                        }}
                        className={cn(
                          "mb-1 block w-full cursor-pointer rounded-md px-1.5 py-1 text-left text-xs leading-4 outline-2 -outline-offset-1 outline-transparent hover:outline-border",
                          className,
                          n.key === selectedKey && "outline-foreground!"
                        )}
                      >
                        <span className="block truncate font-semibold text-foreground">
                          {n.venueName}
                        </span>
                        <span className="block truncate text-muted-foreground">{n.roundName}</span>
                        <span className="block truncate font-medium">{text}</span>
                        {judging ? (
                          <span className="block font-medium text-foreground">Judging</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              );
            })}
        </div>
        {undatedRounds.length > 0 ? (
          <p className="m-0 mt-3 text-xs text-muted-foreground">
            Not shown because they have no date yet: {undatedRounds.join(", ")}.
          </p>
        ) : null}
      </section>

      {selected ? (
        <section
          ref={panel}
          aria-label="Timeslots"
          className="scroll-mb-4 rounded-lg bg-white p-4 lg:sticky lg:top-16"
        >
          <h2 className="m-0 text-base font-semibold">{selected.venueName}</h2>
          <p className="m-0 text-sm text-muted-foreground">
            {parse(selected.date).toLocaleDateString("en-AU", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
            , {selected.roundName}
          </p>
          <p className="mt-3 mb-1 text-sm font-medium">
            {own ? "Tick the times you are free" : "Times they are free"}
          </p>
          {selected.slots.map((s) => (
            <div key={s.id} className="border-b py-2">
              <Checkbox
                checked={s.available}
                onChange={(e) => save(selected, [s.id], e.target.checked)}
              >
                {s.time}
              </Checkbox>
              {s.judgingIn ? (
                <p
                  className={cn(
                    "m-0 ps-6 text-xs",
                    s.available ? "text-muted-foreground" : "text-destructive"
                  )}
                >
                  {own ? "You are" : "They are"} judging in {s.judgingIn}
                  {s.available ? "" : own ? ". Tell the organisers so they can replace you" : ""}
                </p>
              ) : null}
            </div>
          ))}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              onClick={() =>
                save(
                  selected,
                  selected.slots.map((s) => s.id),
                  true
                )
              }
            >
              Free all night
            </Button>
            <Button
              onClick={() =>
                save(
                  selected,
                  selected.slots.map((s) => s.id),
                  false
                )
              }
            >
              Not free
            </Button>
          </div>
          <p className="m-0 mt-3 text-xs text-muted-foreground">
            {selected.answered
              ? "Changes save as you make them."
              : `${own ? "You are" : "They are"} counted as free until ${own ? "you" : "they"} answer.`}
          </p>
        </section>
      ) : null}
    </div>
  );
}
