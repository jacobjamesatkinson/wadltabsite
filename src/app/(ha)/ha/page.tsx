import { db } from "@/db";
import { requireAuth } from "@/lib/auth/session";
import { canManageVenue } from "@/lib/permissions";
import { PageHeader } from "@/components/page-header";
import { LinkButton } from "@/components/link-button";
import { SectionCards } from "@/components/section-cards";

export default async function HaOverviewPage() {
  const ctx = await requireAuth();
  const [allVenues, allDebates, ballots] = await Promise.all([
    db.query.venues.findMany(),
    db.query.debates.findMany(),
    db.query.ballots.findMany(),
  ]);
  const venues = allVenues.filter((v) => canManageVenue(ctx, v.id));
  const debates = allDebates.filter((d) => canManageVenue(ctx, d.venueId));
  const debateIds = new Set(debates.map((d) => d.id));
  const pending = ballots.filter(
    (b) => debateIds.has(b.debateId) && !b.discarded && (b.needsReview || b.status === "submitted")
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Head adjudicator overview"
        description="Venue and debate workspace for your authorised scope"
        actions={
          <LinkButton type="primary" href="/ha/draw" size="small">
            Open draw
          </LinkButton>
        }
      />
      <SectionCards
        cards={[
          { label: "Venues", value: venues.length, hint: "In your scope" },
          { label: "Debates", value: debates.length, hint: "Scheduled and completed" },
          {
            label: "Ballots to review",
            value: pending.length,
            badge: pending.length > 0 ? "Action needed" : "Clear",
          },
        ]}
      />
    </div>
  );
}
