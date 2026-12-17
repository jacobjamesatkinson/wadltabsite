import { Card, Statistic, Tag } from "@/components/antd";

export type StatCard = {
  label: string;
  value: string | number;
  hint?: string;
  badge?: string;
};

export function SectionCards({ cards }: { cards: StatCard[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.label}>
          <div className="flex items-start justify-between gap-2">
            <Statistic title={card.label} value={card.value} groupSeparator="" />
            {card.badge ? <Tag className="me-0!">{card.badge}</Tag> : null}
          </div>
          {card.hint ? <p className="mt-2 text-sm text-muted-foreground">{card.hint}</p> : null}
        </Card>
      ))}
    </div>
  );
}
