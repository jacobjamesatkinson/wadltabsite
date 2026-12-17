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
      <div>
        <Title level={1} className="mb-1! text-2xl!">
          {title}
        </Title>
        {description ? <Text type="secondary">{description}</Text> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
