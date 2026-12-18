-- AlterTable
ALTER TABLE "Client" ADD COLUMN     "contact" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "kind" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "PayRun" ADD COLUMN     "paidAt" TIMESTAMP(3);
