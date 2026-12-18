-- CreateEnum
CREATE TYPE "PersonField" AS ENUM ('invited', 'role', 'email', 'status', 'fullName', 'name', 'title', 'joinedOn', 'phone');

-- CreateTable
CREATE TABLE "PersonChange" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "field" "PersonField" NOT NULL,
    "from" TEXT,
    "to" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "byId" TEXT,

    CONSTRAINT "PersonChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PersonChange_personId_at_idx" ON "PersonChange"("personId", "at");

-- AddForeignKey
ALTER TABLE "PersonChange" ADD CONSTRAINT "PersonChange_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonChange" ADD CONSTRAINT "PersonChange_byId_fkey" FOREIGN KEY ("byId") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

