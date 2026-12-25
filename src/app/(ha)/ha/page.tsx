import { db } from "@/db";
import { requireAuth } from "@/lib/auth/session";
import { canManageVenue } from "@/lib/permissions";
import { PageHeader } from "@/components/page-header";
import { LinkButton } from "@/components/link-button";
import { StatStrip } from "@/components/stat-strip";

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
        actions={
          <LinkButton type="primary" href="/ha/draw" size="small">
            Open draw
          </LinkButton>
        }
      />
      <StatStrip
        items={[
          { label: "Venues", value: venues.length },
          { label: "Debates", value: debates.length },
          { label: "Ballots to review", value: pending.length, warn: pending.length > 0 },
        ]}
      />
    </div>
  );
}
