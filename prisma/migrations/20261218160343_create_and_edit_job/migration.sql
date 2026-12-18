-- CreateEnum
CREATE TYPE "JobField" AS ENUM ('title', 'deadline', 'amount', 'brief', 'lead', 'helpers', 'parked', 'final', 'file', 'payment');

-- CreateTable
CREATE TABLE "JobChange" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "field" "JobField" NOT NULL,
    "from" TEXT,
    "to" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "byId" TEXT NOT NULL,

    CONSTRAINT "JobChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "JobChange_jobId_at_idx" ON "JobChange"("jobId", "at");

-- AddForeignKey
ALTER TABLE "JobChange" ADD CONSTRAINT "JobChange_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobChange" ADD CONSTRAINT "JobChange_byId_fkey" FOREIGN KEY ("byId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A client typed into the New job form is matched to an existing one by name,
-- ignoring case, so the same client is never added twice.
CREATE UNIQUE INDEX "Client_name_lower_key" ON "Client"(lower("name"));
