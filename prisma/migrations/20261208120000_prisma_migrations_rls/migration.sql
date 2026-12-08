-- RLS backstop for Prisma's own bookkeeping table (Gate D review, finding F2). It lives in
-- the public schema like the app tables. Prisma connects as the table owner, which bypasses RLS,
-- so migrate keeps working; no policies, so the Data API (if ever turned on) sees nothing.
ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
