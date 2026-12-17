import { Card, Statistic } from "@/components/antd";

/** Compact row of figures for one panel. */
export function StatStrip({
  items,
}: {
  items: { label: string; value: string | number; warn?: boolean; extra?: React.ReactNode }[];
}) {
  return (
    <Card size="small">
      <div className="flex flex-wrap gap-x-10 gap-y-4">
        {items.map((item) => (
          <div key={item.label}>
            <Statistic
              title={item.label}
              value={item.value}
              styles={{ content: { fontSize: 20, color: item.warn ? "#ad6800" : undefined } }}
            />
            {item.extra}
          </div>
        ))}
      </div>
    </Card>
  );
}
