// Prisma CLI config (Prisma 7). The CLI does not load env files itself, so dotenv reads `.env`
// (dev). Variables already set in the environment win, which is how `db:migrate:test` and CI
// point the CLI at the test database instead.
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    // `prisma db seed` (npm run db:seed / db:seed:test). Node runs the TypeScript file natively.
    seed: "node prisma/seed.ts",
  },
  datasource: {
    // Migrations use the session-mode pooler (DIRECT_URL), never the transaction pooler.
    // `?? ""` instead of env(): env() throws when unset, which would break `prisma generate` in CI.
    url: process.env.DIRECT_URL ?? "",
  },
});
