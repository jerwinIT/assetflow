import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Architecture guardrail: only src/server/db/** may touch the Prisma client.
  // Everything else goes through services → org-scoped repositories (docs/architecture.md).
  {
    files: ["**/*.{ts,tsx,mts,js,mjs}"],
    // prisma/seed.ts is database tooling (synthetic seed data), not app code.
    ignores: ["src/server/db/**", "prisma/seed.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@prisma/client",
              message: "Use the org-scoped repositories in src/server/db instead.",
            },
          ],
          patterns: [
            {
              group: ["@/server/db/client", "@/server/db/generated/**", "**/server/db/client", "**/server/db/generated/**"],
              message: "Only src/server/db/** may import the Prisma client. Use a service or repository.",
            },
          ],
        },
      ],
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
