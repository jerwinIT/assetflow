-- AlterTable
ALTER TABLE "AssetActivity" ADD COLUMN     "importJobId" TEXT;

-- AddForeignKey
ALTER TABLE "AssetActivity" ADD CONSTRAINT "AssetActivity_importJobId_fkey" FOREIGN KEY ("importJobId") REFERENCES "ImportJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;
