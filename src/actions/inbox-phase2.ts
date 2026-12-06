"use server";

import { revalidatePath } from "next/cache";
import { addDays, format, setHours, startOfDay } from "date-fns";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";

function revalidateAll() {
  revalidatePath("/inbox");
  revalidatePath("/reminders");
  revalidatePath("/calendar");
  revalidatePath("/notes");
  revalidatePath("/dashboard");
}

export async function markAllOverdueDone() {
  const user = await requireApiUser();
  if (!user) return;
  const todayStart = startOfDay(new Date());
  await db.reminder.updateMany({
    where: { userId: user.id, completed: false, remindAt: { lt: todayStart } },
    data: { completed: true, completedAt: new Date() }
  });
  revalidateAll();
}

export async function moveOverdueToTomorrow() {
  const user = await requireApiUser();
  if (!user) return;
  const todayStart = startOfDay(new Date());
  const tomorrow = setHours(startOfDay(addDays(new Date(), 1)), 9);
  await db.reminder.updateMany({
    where: { userId: user.id, completed: false, remindAt: { lt: todayStart } },
    data: { remindAt: tomorrow, snoozedUntil: null }
  });
  revalidateAll();
}

export async function setReminderForDocument(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  const doc = await db.document.findFirst({ where: { id, userId: user.id } });
  if (!doc) return;

  const expiry = doc.expiryDate ?? new Date();
  const reminderDate = setHours(startOfDay(addDays(expiry, -7)), 9);
  const remindAt = reminderDate <= new Date() ? setHours(addDays(new Date(), 1), 9) : reminderDate;

  await db.reminder.create({
    data: {
      userId: user.id,
      title: `Document expiring: ${doc.title}`,
      notes: `Review and renew this ${doc.category.toLowerCase()} document.`,
      remindAt,
      repeat: "none",
      source: "inbox"
    }
  });
  revalidateAll();
}

export async function moveYesterdayPlanToToday() {
  const user = await requireApiUser();
  if (!user) return;
  const now = new Date();
  const y = format(startOfDay(addDays(now, -1)), "yyyy-MM-dd");
  const t = format(startOfDay(now), "yyyy-MM-dd");
  await db.planItem.updateMany({
    where: { userId: user.id, date: y, done: false },
    data: { date: t }
  });
  revalidateAll();
}