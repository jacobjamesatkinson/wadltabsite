"use client";

import { AntdRegistry } from "@ant-design/nextjs-registry";
import { App, ConfigProvider } from "antd";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { wadlTheme } from "@/lib/theme";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AntdRegistry layer>
      <ConfigProvider
        theme={wadlTheme}
        card={{ variant: "borderless" }}
        tag={{ variant: "filled" }}
      >
        <App>
          <NuqsAdapter>{children}</NuqsAdapter>
        </App>
      </ConfigProvider>
    </AntdRegistry>
  );
}
