import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

// Two projects (Node environment):
// - unit: pure business-rule tests, no database, no env needed.
// - db:   `*.db.test.ts` (in src/, plus tests/setup/ for test tooling) against the TEST database only. tests/setup/vitest-db.ts loads
//         .env.test.local (or CI secrets) and refuses the dev database. Files run one at a time
//         because they share one database.
// jsdom / Testing Library are added only when a task needs component tests.
export default defineConfig({
  resolve: {
    tsconfigPaths: true, // `@/*` alias from tsconfig.json (native in current Vite)
    alias: {
      // `server-only` throws outside a React Server environment; tests run server code directly.
      "server-only": fileURLToPath(new URL("./tests/setup/server-only-stub.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    exclude: ["node_modules/**", "tests/e2e/**"],
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["src/**/*.test.ts"],
          exclude: ["src/**/*.db.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "db",
          include: ["src/**/*.db.test.ts", "tests/setup/**/*.db.test.ts"],
          setupFiles: ["./tests/setup/vitest-db.ts"],
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
    ],
  },
});
