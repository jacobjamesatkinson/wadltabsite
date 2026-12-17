import { Tag } from "@/components/antd";
import type { DebateFlag } from "@/db/schema";
import { cn } from "@/lib/utils";

const FLAG_META: Record<DebateFlag, { label: string; color: string }> = {
  pullup: { label: "Pull-up", color: "blue" },
  rematch: { label: "Rematch", color: "gold" },
  same_institution: { label: "Same school", color: "gold" },
  one_up_one_down: { label: "1u1d", color: "purple" },
  manual: { label: "Edited", color: "default" },
  bubble: { label: "Intermediate", color: "blue" },
};

export function DrawFlags({ flags, className }: { flags: DebateFlag[]; className?: string }) {
  if (flags.length === 0) return null;
  return (
    <span className={cn("inline-flex flex-wrap gap-1", className)}>
      {flags.map((f) => {
        const meta = FLAG_META[f];
        if (!meta) return null;
        return (
          <Tag key={f} color={meta.color} className="me-0!">
            {meta.label}
          </Tag>
        );
      })}
    </span>
  );
}
