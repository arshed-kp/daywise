-- AlterTable
ALTER TABLE "Reminder" ADD COLUMN "type" TEXT NOT NULL DEFAULT 'other';
ALTER TABLE "Reminder" ADD COLUMN "remindBefore" TEXT NOT NULL DEFAULT 'on-the-day';
ALTER TABLE "Reminder" ADD COLUMN "snoozedUntil" DATETIME;