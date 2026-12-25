import Text from "antd/es/typography/Text";
import Title from "antd/es/typography/Title";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <Title level={1} className="mb-0! text-xl! leading-7! font-bold!">
          {title}
        </Title>
        {description ? <Text type="secondary">{description}</Text> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2 sm:max-w-1/2">{actions}</div> : null}
    </div>
  );
}
