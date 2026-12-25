import { cn } from "@/lib/utils";

/** One row of figures. */
export function StatStrip({
  items,
}: {
  items: { label: string; value: string | number; warn?: boolean; extra?: React.ReactNode }[];
}) {
  return (
    <dl className="flex flex-wrap gap-x-12 gap-y-4 rounded-lg bg-white p-4">
      {items.map((item) => (
        <div key={item.label}>
          <dt className="text-xs text-muted-foreground">{item.label}</dt>
          <dd className={cn("text-xl font-semibold tabular-nums", item.warn && "text-warning")}>
            {item.value}
          </dd>
          {item.extra ? <dd>{item.extra}</dd> : null}
        </div>
      ))}
    </dl>
  );
}
