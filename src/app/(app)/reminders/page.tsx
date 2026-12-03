import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { toDateTimeLocalValue } from "@/lib/dates";
import { RemindersClient } from "@/components/reminders/RemindersClient";

export const metadata: Metadata = {
  title: "Reminders"
};

export default async function RemindersPage() {
  const user = await requireUser();
  const reminders = await db.reminder.findMany({
    where: { userId: user.id },
    orderBy: [{ completed: "asc" }, { remindAt: "asc" }]
  });

  const now = new Date();
  const defaultDate = toDateTimeLocalValue(new Date(now.getTime() + 60 * 60 * 1000));

  return (
    <RemindersClient
      initialReminders={reminders}
      defaultDate={defaultDate}
    />
  );
}