import { LinkTabs } from "@/components/link-tabs";
import { ROUND_STEPS } from "@/components/nav/nav-config";

export function RoundStepNav({
  roundId,
  roundName,
  current,
}: {
  roundId: string;
  roundName: string;
  current: (typeof ROUND_STEPS)[number]["slug"];
}) {
  const href = (slug: string) => `/admin/rounds/${roundId}/${slug}`;
  return (
    <div>
      <p className="text-sm font-medium text-muted-foreground">{roundName}</p>
      <LinkTabs
        ariaLabel={`${roundName} steps`}
        activeHref={href(current)}
        items={ROUND_STEPS.map((step, index) => ({
          href: href(step.slug),
          label: `${index + 1}. ${step.title}`,
        }))}
      />
    </div>
  );
}
