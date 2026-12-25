import { Alert } from "@/components/antd";
import { LinkButton } from "@/components/link-button";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BallotForm } from "@/components/ballots/ballot-form";
import { BallotHistory } from "@/components/ballots/ballot-history";
import { PageCrumb } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/page-header";
import { requireAuth } from "@/lib/auth/session";
import { panelNames } from "@/lib/adjudicators/roles";
import { loadBallotDebate } from "@/lib/ballots/load";
import { canReviewBallots } from "@/lib/permissions";
import { RoundStepNav } from "../../../round-step-nav";

export default async function AdminBallotPage({
  params,
}: {
  params: Promise<{ roundId: string; debateId: string }>;
}) {
  const { roundId, debateId } = await params;
  const ctx = await requireAuth();
  const debate = await loadBallotDebate(debateId);
  if (!debate || debate.roundId !== roundId) notFound();
  const canConfirm = canReviewBallots(ctx, debate.venueId);
  const returnTo = `/admin/rounds/${roundId}/results`;

  return (
    <div className="space-y-6">
      <PageCrumb label="Ballot" />
      <RoundStepNav roundId={roundId} roundName={debate.roundName} current="results" />
      <PageHeader
        title={`${debate.affirmative?.name ?? "—"} v ${debate.negative?.name ?? "—"}`}
        description={`${debate.venue}, ${debate.timeslot}, room ${debate.room}${debate.adjudicators.length ? `, ${panelNames(debate.adjudicators)}` : ""}`}
        actions={<LinkButton href={returnTo}>Back to results</LinkButton>}
      />

      {!debate.affirmative || !debate.negative ? (
        <p className="text-sm text-destructive">
          This debate is missing a team.{" "}
          <Link href={`/admin/rounds/${roundId}/draw`} className="underline underline-offset-2">
            Fix the matchup
          </Link>{" "}
          before entering a ballot.
        </p>
      ) : (
        <>
          {debate.current?.status === "accepted" ? (
            <Alert
              type="warning"
              showIcon
              title={
                <>
                  A confirmed ballot already exists (v{debate.current.version}). Saving a new ballot
                  creates a new version; confirming it replaces the current result.
                </>
              }
            />
          ) : null}
          <BallotForm
            debateId={debate.id}
            affirmative={debate.affirmative}
            negative={debate.negative}
            scores={debate.scores}
            existing={debate.current}
            canConfirm={canConfirm}
            returnTo={returnTo}
          />
          <BallotHistory debate={debate} />
        </>
      )}
    </div>
  );
}
