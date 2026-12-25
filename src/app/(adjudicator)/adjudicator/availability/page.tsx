import { Alert } from "@/components/antd";
import { AvailabilityCalendar } from "@/components/availability-calendar";
import { PageHeader } from "@/components/page-header";
import { db } from "@/db";
import { loadNights } from "@/lib/adjudicators/nights";
import { requireAuth } from "@/lib/auth/session";
import { formatLocalDate } from "@/lib/roster/dates";

export default async function AvailabilityPage() {
  const ctx = await requireAuth();
  const profile = await db.query.adjudicatorProfiles.findFirst({
    where: (t, { eq: e }) => e(t.userId, ctx.userId),
  });
  if (!profile) {
    return (
      <div className="space-y-4">
        <PageHeader title="Availability" />
        <Alert
          type="warning"
          showIcon
          title="No adjudicator profile is linked to your account. Ask an administrator."
        />
      </div>
    );
  }

  const { nights, undatedRounds } = await loadNights(profile.id, { showDrafts: false });
  return (
    <div className="space-y-4">
      <PageHeader
        title="Availability"
        description="Choose a night, then tick the times you can judge."
      />
      <AvailabilityCalendar
        adjudicatorId={profile.id}
        nights={nights}
        undatedRounds={undatedRounds}
        today={formatLocalDate(new Date())}
        own
      />
    </div>
  );
}
