import { Tag } from "@/components/antd";

type Tone = "success" | "warning" | "error" | "default";

const STATUS: Record<string, { tone: Tone }> = {
  active: { tone: "success" },
  approved: { tone: "success" },
  available: { tone: "success" },
  confirmed: { tone: "success" },
  published: { tone: "success" },
  running: { tone: "success" },
  won: { tone: "success" },
  win: { tone: "success" },
  draft: { tone: "warning" },
  invited: { tone: "warning" },
  pending: { tone: "default" },
  unconfirmed: { tone: "warning" },
  declined: { tone: "error" },
  disabled: { tone: "error" },
  lost: { tone: "error" },
  loss: { tone: "error" },
  rejected: { tone: "error" },
  suspended: { tone: "error" },
  withdrawn: { tone: "error" },
};

/** A stored status as a coloured label. Unknown statuses are shown in a neutral colour. */
export function StatusTag({ status, label }: { status: string; label?: string }) {
  const known = STATUS[status.toLowerCase()];
  const words = status.replaceAll("_", " ");
  return (
    <Tag color={known?.tone ?? "default"} className="me-0!">
      {label ?? words.charAt(0).toUpperCase() + words.slice(1)}
    </Tag>
  );
}
