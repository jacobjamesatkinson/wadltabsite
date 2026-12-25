import { Alert } from "@/components/antd";
import { LinkButton } from "@/components/link-button";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { BallotForm } from "@/components/ballots/ballot-form";
import { PageHeader } from "@/components/page-header";
import { isJudge } from "@/lib/adjudicators/roles";
import { requireAuth } from "@/lib/auth/session";
import { loadBallotDebate } from "@/lib/ballots/load";
import { canReviewBallots } from "@/lib/permissions";

export default async function AdjudicatorBallotPage({
  params,
}: {
  params: Promise<{ debateId: string }>;
}) {
  const { debateId } = await params;
  const ctx = await requireAuth();
  const profile = await db.query.adjudicatorProfiles.findFirst({
    where: (t, { eq: e }) => e(t.userId, ctx.userId),
  });
  const debate = await loadBallotDebate(debateId);
  if (!debate) notFound();

  const canReview = canReviewBallots(ctx, debate.venueId);
  const allocated = profile ? debate.adjudicators.some((a) => a.id === profile.id && isJudge(a.role)) : false;
  if (!allocated && !canReview) notFound();

  const returnTo = "/adjudicator/ballots";
  const locked = debate.current?.status === "accepted" && !canReview;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${debate.affirmative?.name ?? "—"} v ${debate.negative?.name ?? "—"}`}
        description={`${debate.roundName}, ${debate.venue}, ${debate.timeslot}, room ${debate.room}`}
        actions={<LinkButton href={returnTo}>Back</LinkButton>}
      />
      {!debate.affirmative || !debate.negative ? (
        <Alert
          type="error"
          showIcon
          title="This debate is missing a team. Ask the tab team to fix the matchup."
        />
      ) : locked ? (
        <Alert
          type="info"
          showIcon
          title={
            <>
              This result has been confirmed ({debate.current?.affTotal}–{debate.current?.negTotal}
              ). Contact the tab team if it needs changing.
            </>
          }
        />
      ) : (
        <BallotForm
          debateId={debate.id}
          affirmative={debate.affirmative}
          negative={debate.negative}
          scores={debate.scores}
          existing={debate.current}
          canConfirm={canReview}
          returnTo={returnTo}
        />
      )}
    </div>
  );
}
