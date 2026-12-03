import { defineConfig } from "vitest/config";

// Unit tests for business rules (Node environment). jsdom / Testing Library are added only
// when a task needs component tests. DB-backed tests will load env via tests/setup/test-env.ts.
export default defineConfig({
  resolve: {
    tsconfigPaths: true, // `@/*` alias from tsconfig.json (native in current Vite)
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    exclude: ["node_modules/**", "tests/e2e/**"],
  },
});
