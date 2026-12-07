import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const PRISMA_PATH = {
  name: "@prisma/client",
  message: "Use the org-scoped repositories in src/server/db instead.",
};
const PRISMA_PATTERN = {
  group: ["@/server/db/client", "@/server/db/generated/**", "**/server/db/client", "**/server/db/generated/**"],
  message: "Only src/server/db/** may import the Prisma client. Use a service or repository.",
};
const ANTHROPIC_PATH = {
  name: "@anthropic-ai/sdk",
  message: "Only src/server/ai/** may call the model. Use the ModelClient from src/server/ai/model-client.ts.",
};
const ANTHROPIC_PATTERN = { group: ["@anthropic-ai/*", "@anthropic-ai/**"], message: ANTHROPIC_PATH.message };

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Architecture guardrails (docs/architecture.md):
  // - only src/server/db/** may touch the Prisma client; everything else goes through services →
  //   org-scoped repositories;
  // - only src/server/ai/** may import the Anthropic SDK (the one place the API key is read).
  // Flat config replaces a rule per matching block, so the ai/ block repeats the Prisma part.
  {
    files: ["**/*.{ts,tsx,mts,js,mjs}"],
    // prisma/seed.ts is database tooling (synthetic seed data), not app code.
    ignores: ["src/server/db/**", "src/server/ai/**", "prisma/seed.ts"],
    rules: {
      "no-restricted-imports": ["error", { paths: [PRISMA_PATH, ANTHROPIC_PATH], patterns: [PRISMA_PATTERN, ANTHROPIC_PATTERN] }],
    },
  },
  {
    files: ["src/server/ai/**/*.{ts,tsx,mts,js,mjs}"],
    rules: {
      "no-restricted-imports": ["error", { paths: [PRISMA_PATH], patterns: [PRISMA_PATTERN] }],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated / tool output:
    "src/server/db/generated/**",
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
