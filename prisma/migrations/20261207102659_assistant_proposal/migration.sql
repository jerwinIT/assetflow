-- CreateEnum
CREATE TYPE "AssistantProposalStatus" AS ENUM ('PENDING', 'PROPOSED', 'BLOCKED', 'ERROR', 'CONFIRMED', 'CANCELLED', 'FAILED');

-- CreateEnum
CREATE TYPE "AssistantAction" AS ENUM ('CREATE', 'UPDATE', 'ARCHIVE', 'RESTORE', 'NONE');

-- CreateTable
CREATE TABLE "AssistantProposal" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "status" "AssistantProposalStatus" NOT NULL DEFAULT 'PENDING',
    "requestText" TEXT NOT NULL,
    "action" "AssistantAction",
    "assetId" TEXT,
    "assetUpdatedAt" TIMESTAMP(3),
    "input" JSONB,
    "before" JSONB,
    "after" JSONB,
    "problem" TEXT,
    "errorCode" TEXT,
    "model" TEXT,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "latencyMs" INTEGER,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssistantProposal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssistantProposal_organizationId_createdAt_idx" ON "AssistantProposal"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "AssistantProposal_createdById_createdAt_idx" ON "AssistantProposal"("createdById", "createdAt");

-- CreateIndex
CREATE INDEX "AssistantProposal_createdAt_idx" ON "AssistantProposal"("createdAt");

-- AddForeignKey
ALTER TABLE "AssistantProposal" ADD CONSTRAINT "AssistantProposal_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssistantProposal" ADD CONSTRAINT "AssistantProposal_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssistantProposal" ADD CONSTRAINT "AssistantProposal_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssistantProposal" ADD CONSTRAINT "AssistantProposal_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Supabase Data API backstop: RLS on, no policies (Prisma connects as the table owner, which bypasses RLS).
ALTER TABLE "AssistantProposal" ENABLE ROW LEVEL SECURITY;
