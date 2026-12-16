import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  transpilePackages: ["@nexo/core", "@nexo/tickets-client", "@nexo/agent"],
  serverExternalPackages: ["better-sqlite3"],
  typedRoutes: true,
  poweredByHeader: false,
  devIndicators: false,
};

export default nextConfig;
