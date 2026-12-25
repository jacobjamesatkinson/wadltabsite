import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { DivisionChip } from "@/components/division-chip";
import { dash, DetailCard, EmailLink, Field, none, Row } from "@/components/record";
import { StatusTag } from "@/components/status-tag";

export type TeamSummaryData = {
  displayName: string;
  id: string;
  status: string;
  institution: { id: string; name: string; shortName: string; logoUrl: string | null } | null;
  venue: string | null;
  division: string;
  divisionChipColor: string | null;
  timeslot: string | null;
  coordinators: Array<{ name: string; email: string }>;
  record: {
    winLoss: string;
    average: string | null;
    deviation: string | null;
    drawStrength: string | null;
    divisionRank: string | null;
    venueRank: string | null;
    adjudicatorConflicts: number;
    teamConflicts: number;
  };
};

/** Header card and the Record, Coordinator and Notes cards. */
export function TeamSummary({ data, actions }: { data: TeamSummaryData; actions?: ReactNode }) {
  const { record, institution } = data;
  const [coordinator, ...others] = data.coordinators;

  return (
    <div className="flex flex-col gap-3">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-lg bg-white p-4">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          {institution?.logoUrl ? (
            <Image
              src={institution.logoUrl}
              alt=""
              width={48}
              height={48}
              unoptimized
              className="size-12 shrink-0 object-contain"
            />
          ) : (
            <span
              aria-hidden
              className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-foreground text-[11px] font-semibold text-white"
            >
              {(institution?.shortName ?? data.displayName).slice(0, 5)}
            </span>
          )}
          <div className="flex min-w-0 flex-col items-start gap-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl leading-7 font-bold">{data.displayName}</h1>
              <DivisionChip name={data.division} color={data.divisionChipColor} />
              <StatusTag status={data.status} />
            </div>
            {institution ? (
              <Link
                href={`/admin/institutions/${institution.id}`}
                className="plain-link text-[13px] leading-[normal] text-muted-foreground!"
              >
                {institution.name}
              </Link>
            ) : (
              <span className="text-[13px] leading-[normal] text-muted-foreground">
                Independent team
              </span>
            )}
          </div>
          <span aria-hidden className="hidden h-9 w-px bg-border sm:block" />
          <dl className="m-0 flex flex-wrap items-start gap-x-10 gap-y-2 sm:pl-3">
            <Field label="Team ID" strong>
              {data.id}
            </Field>
            <Field label="Venue" strong>
              {data.venue ?? dash}
            </Field>
            <Field label="Default timeslot" strong>
              {data.timeslot ?? dash}
            </Field>
          </dl>
        </div>
        {actions}
      </header>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[427fr_377fr_372fr]">
        <DetailCard title="Record">
          <Row line>
            <Field label="W-L" title="Wins and losses">
              {record.winLoss}
            </Field>
            <Field label="Avg" title="Average total speaker score">
              {record.average ?? dash}
            </Field>
            <Field label="Std deviation" title="Standard deviation of total speaker scores">
              {record.deviation ?? dash}
            </Field>
            <Field label="DSSS" title="Draw strength: opponents' speaker scores added up">
              {record.drawStrength ?? dash}
            </Field>
          </Row>
          <Row>
            <Field label="Div rank" title="Rank in the whole division">
              {record.divisionRank ?? dash}
            </Field>
            <Field label="Venue rank" title="Rank among this division's teams at the same venue">
              {record.venueRank ?? dash}
            </Field>
            <Field label="Adj conflicts" title="Adjudicators who should not judge this team">
              {record.adjudicatorConflicts}
            </Field>
            <Field label="Team conflicts" title="Teams from the same school in this division">
              {record.teamConflicts}
            </Field>
          </Row>
        </DetailCard>

        <DetailCard title="Coordinator">
          <Row line>
            <Field label="Name">{coordinator?.name ?? none}</Field>
            <Field label="Mobile">{none}</Field>
          </Row>
          <Row>
            <Field label="Email">
              {coordinator ? (
                <EmailLink email={coordinator.email} />
              ) : (
                none
              )}
            </Field>
            <Field label="Other coordinators">
              {others.length > 0 ? others.map((c) => c.name).join(", ") : none}
            </Field>
          </Row>
        </DetailCard>

        <DetailCard title="Notes">
          <p className="text-xs text-muted-foreground">No notes for this team</p>
        </DetailCard>
      </div>
    </div>
  );
}
