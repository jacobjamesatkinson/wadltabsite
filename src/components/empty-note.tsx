"use client";

import { Card, Empty } from "antd";

/** Placeholder shown where a list or table would be. */
export function EmptyNote({ children }: { children: React.ReactNode }) {
  return (
    <Card>
      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={children} />
    </Card>
  );
}
