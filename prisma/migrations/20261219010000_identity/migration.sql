
-- CreateEnum
CREATE TYPE "PersonStatus" AS ENUM ('invited', 'active', 'closed');

-- CreateEnum
CREATE TYPE "AvatarMode" AS ENUM ('initials', 'google');

-- CreateEnum
CREATE TYPE "LopRule" AS ENUM ('calendar_days', 'working_days');

-- CreateEnum
CREATE TYPE "HalfDayRule" AS ENUM ('half', 'full', 'none');

-- CreateEnum
CREATE TYPE "SettingKey" AS ENUM ('name', 'workingDays', 'payDay', 'paidLeaveDaysPerYear', 'lopRule', 'carryOverCap', 'halfDayRule', 'holidayAdded', 'holidayRemoved');

-- AlterTable
ALTER TABLE "PayRun" ADD COLUMN     "rules" JSONB;

-- AlterTable
ALTER TABLE "Person" ADD COLUMN     "avatarMode" "AvatarMode" NOT NULL DEFAULT 'initials',
ADD COLUMN     "closedAt" TIMESTAMP(3),
ADD COLUMN     "closedById" TEXT,
ADD COLUMN     "email" TEXT,
ADD COLUMN     "firstSignInAt" TIMESTAMP(3),
ADD COLUMN     "fullName" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "googleImage" TEXT,
ADD COLUMN     "googleSub" TEXT,
ADD COLUMN     "invitedAt" TIMESTAMP(3),
ADD COLUMN     "invitedById" TEXT,
ADD COLUMN     "joinedOn" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "lastWorkingDay" DATE,
ADD COLUMN     "phone" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "status" "PersonStatus" NOT NULL DEFAULT 'active',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "updatedById" TEXT;

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "sessionToken" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalaryChange" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "monthlyAmount" INTEGER NOT NULL,
    "effectiveMonth" DATE NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SalaryChange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaveAdjustment" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "days" DECIMAL(4,1) NOT NULL,
    "year" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeaveAdjustment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgencySettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "name" TEXT NOT NULL DEFAULT 'agency',
    "workingDays" INTEGER[] DEFAULT ARRAY[1, 2, 3, 4, 5, 6]::INTEGER[],
    "payDay" INTEGER NOT NULL DEFAULT 1,
    "paidLeaveDaysPerYear" INTEGER NOT NULL DEFAULT 12,
    "lopRule" "LopRule" NOT NULL DEFAULT 'calendar_days',
    "carryOverCap" INTEGER NOT NULL DEFAULT 0,
    "halfDayRule" "HalfDayRule" NOT NULL DEFAULT 'half',
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedById" TEXT,

    CONSTRAINT "AgencySettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SettingChange" (
    "id" TEXT NOT NULL,
    "key" "SettingKey" NOT NULL,
    "oldValue" TEXT,
    "newValue" TEXT,
    "effectiveMonth" DATE,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SettingChange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Holiday" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "name" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Holiday_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Session_sessionToken_key" ON "Session"("sessionToken");

-- CreateIndex
CREATE INDEX "Session_personId_idx" ON "Session"("personId");

-- CreateIndex
CREATE INDEX "SalaryChange_personId_effectiveMonth_idx" ON "SalaryChange"("personId", "effectiveMonth");

-- CreateIndex
CREATE INDEX "LeaveAdjustment_personId_year_idx" ON "LeaveAdjustment"("personId", "year");

-- CreateIndex
CREATE INDEX "SettingChange_key_effectiveMonth_idx" ON "SettingChange"("key", "effectiveMonth");

-- CreateIndex
CREATE UNIQUE INDEX "Holiday_date_key" ON "Holiday"("date");

-- CreateIndex
CREATE UNIQUE INDEX "Person_email_key" ON "Person"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Person_googleSub_key" ON "Person"("googleSub");

-- AddForeignKey
ALTER TABLE "Person" ADD CONSTRAINT "Person_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Person" ADD CONSTRAINT "Person_closedById_fkey" FOREIGN KEY ("closedById") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Person" ADD CONSTRAINT "Person_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryChange" ADD CONSTRAINT "SalaryChange_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryChange" ADD CONSTRAINT "SalaryChange_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveAdjustment" ADD CONSTRAINT "LeaveAdjustment_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveAdjustment" ADD CONSTRAINT "LeaveAdjustment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgencySettings" ADD CONSTRAINT "AgencySettings_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SettingChange" ADD CONSTRAINT "SettingChange_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Holiday" ADD CONSTRAINT "Holiday_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ── Data: copy what the app knew into the new places ─────────────────
-- Runs once. On an empty database (a fresh production one) it copies nothing
-- but the agency's starting rules.

-- Where everyone is, and the names they already had.
UPDATE "Person" SET
  "status" = CASE WHEN "active" THEN 'active'::"PersonStatus" ELSE 'closed'::"PersonStatus" END,
  "closedAt" = CASE WHEN "active" THEN NULL ELSE now() END,
  "fullName" = "name",
  "joinedOn" = ("createdAt" AT TIME ZONE 'Asia/Kolkata')::date,
  "updatedAt" = now();

-- The earliest month already in the data (attendance or a pay run), else this
-- month in the agency's time zone: history starts there.
CREATE TEMP TABLE "_identity_start" AS
SELECT COALESCE(
  date_trunc('month', LEAST(
    (SELECT min("date") FROM "Attendance"),
    (SELECT min("month") FROM "PayRun")
  ))::date,
  date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata')::date
) AS "month",
(SELECT "id" FROM "Person" WHERE "role" = 'owner' ORDER BY "createdAt" LIMIT 1) AS "ownerId";

-- Salaries: each one becomes the first entry of that person's pay history.
INSERT INTO "SalaryChange" ("id", "personId", "monthlyAmount", "effectiveMonth", "note", "createdById", "createdAt")
SELECT 'salary-start-' || p."id", p."id", p."monthlySalary", s."month", 'When the app started', NULL, now()
FROM "Person" p CROSS JOIN "_identity_start" s
WHERE p."monthlySalary" > 0;

-- The rules the code used until now: Monday to Saturday, loss of pay ÷ days in
-- the month, a half day is half an unpaid day, paid out on the 1st; and 12
-- days of paid leave a year, which lapse.
INSERT INTO "AgencySettings" ("id", "name", "workingDays", "payDay", "paidLeaveDaysPerYear", "lopRule", "carryOverCap", "halfDayRule", "updatedAt", "updatedById")
SELECT 1, 'agency', ARRAY[1,2,3,4,5,6], 1, 12, 'calendar_days', 0, 'half', now(), NULL;

INSERT INTO "SettingChange" ("id", "key", "oldValue", "newValue", "effectiveMonth", "createdById", "createdAt")
SELECT 'setting-start-' || k."key", k."key"::"SettingKey", NULL, k."value",
       CASE WHEN k."key" = 'name' THEN NULL ELSE s."month" END, NULL, now()
FROM "_identity_start" s CROSS JOIN (VALUES
  ('name', 'agency'),
  ('workingDays', '1,2,3,4,5,6'),
  ('payDay', '1'),
  ('paidLeaveDaysPerYear', '12'),
  ('lopRule', 'calendar_days'),
  ('carryOverCap', '0'),
  ('halfDayRule', 'half')
) AS k("key", "value");

DROP TABLE "_identity_start";

-- ── The old columns go: history is now the only source ───────────────
ALTER TABLE "Person" DROP COLUMN "active", DROP COLUMN "monthlySalary";

-- ── Rules Prisma's schema can't say ──────────────────────────────────
-- Addresses are stored lowercase, so "Neha.P@gmail.com" can't sneak past the unique index.
ALTER TABLE "Person" ADD CONSTRAINT "Person_email_lowercase" CHECK ("email" = lower("email"));
-- One row of agency settings.
ALTER TABLE "AgencySettings" ADD CONSTRAINT "AgencySettings_one_row" CHECK ("id" = 1);
