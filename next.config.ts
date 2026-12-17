import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Only the Dockerfile needs standalone output; `npm start` (Azure) does not support it.
  output: process.env.BUILD_STANDALONE ? "standalone" : undefined,
  turbopack: {
    root: process.cwd(),
  },
  serverExternalPackages: [
    "@electric-sql/pglite",
    "postgres",
    "drizzle-orm",
  ],
  async redirects() {
    return [
      {
        source: "/favicon.ico",
        destination: "/favicon.svg",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
