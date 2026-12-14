-- AlterTable
ALTER TABLE "DeathReport" ADD COLUMN     "pemilikId" TEXT;

-- CreateIndex
CREATE INDEX "DeathReport_pemilikId_idx" ON "DeathReport"("pemilikId");

-- AddForeignKey
ALTER TABLE "DeathReport" ADD CONSTRAINT "DeathReport_pemilikId_fkey" FOREIGN KEY ("pemilikId") REFERENCES "AuthUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;
