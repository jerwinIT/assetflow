import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Don't let `next dev` write AGENTS.md: project instructions live in CLAUDE.md.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  // `next dev` logs every Server Action call with its arguments (assistant request text, form
  // fields). Server logs never carry user input (CLAUDE.md), so turn it off. Production never
  // logged them.
  logging: {
    serverFunctions: false,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
