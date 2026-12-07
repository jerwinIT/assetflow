-- AlterTable
ALTER TABLE "AssetActivity" ADD COLUMN     "proposalId" TEXT;

-- AddForeignKey
ALTER TABLE "AssetActivity" ADD CONSTRAINT "AssetActivity_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "AssistantProposal"("id") ON DELETE SET NULL ON UPDATE CASCADE;
