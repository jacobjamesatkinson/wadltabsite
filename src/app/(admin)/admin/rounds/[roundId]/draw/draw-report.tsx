import { Alert } from "@/components/antd";
import Link from "next/link";
import { StatStrip } from "@/components/stat-strip";
import type { DrawIssue, DrawReport } from "@/lib/draw";
import { cn } from "@/lib/utils";

const SEVERITY: Record<
  DrawIssue["severity"],
  { label: string; type: "error" | "warning" | "info" }
> = {
  fatal: { label: "Must fix", type: "error" },
  warning: { label: "Warnings", type: "warning" },
  info: { label: "Notes", type: "info" },
};

export function DrawReportView({
  report,
  compact = false,
}: {
  report: DrawReport;
  compact?: boolean;
}) {
  const groups = (["fatal", "warning", "info"] as const)
    .map((s) => ({ severity: s, issues: report.issues.filter((i) => i.severity === s) }))
    .filter((g) => g.issues.length > 0);

  if (groups.length === 0) {
    return (
      <Alert
        type="success"
        showIcon
        title="No problems detected. Every team can be paired within its venue, timeslot and division."
      />
    );
  }

  return (
    <div className="space-y-3">
      {groups.map(({ severity, issues }) => (
        <Alert
          key={severity}
          type={SEVERITY[severity].type}
          showIcon
          title={`${SEVERITY[severity].label} (${issues.length})`}
          description={
            <ul className={cn("divide-y", compact && "max-h-64 overflow-y-auto")}>
              {issues.map((issue, i) => (
                <li
                  key={`${issue.code}-${i}`}
                  className="flex items-start justify-between gap-3 py-2"
                >
                  <span>{issue.message}</span>
                  {issue.fixHref ? <Link href={issue.fixHref}>Fix</Link> : null}
                </li>
              ))}
            </ul>
          }
        />
      ))}
    </div>
  );
}

export function DrawStatsStrip({ report }: { report: DrawReport }) {
  const s = report.stats;
  return (
    <StatStrip
      items={[
        { label: "Teams", value: s.teams },
        { label: "Groups", value: s.groups },
        { label: "Debates", value: s.debates },
        { label: "Byes", value: s.byes },
        { label: "Pull-ups", value: s.pullups },
        { label: "Rematches", value: s.rematches },
        { label: "Same school", value: s.sameInstitution },
      ]}
    />
  );
}
