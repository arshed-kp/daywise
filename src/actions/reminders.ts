"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { nextOccurrence } from "@/lib/dates";
import { reminderSchema } from "@/lib/validators";
import type { ActionResult } from "@/lib/types";

export async function createReminderAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const parsed = reminderSchema.safeParse({
    title: formData.get("title"),
    notes: formData.get("notes"),
    remindAt: formData.get("remindAt"),
    repeat: formData.get("repeat") || "none"
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the reminder fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  await db.reminder.create({ data: { userId: user.id, ...parsed.data } });
  revalidatePath("/reminders");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  return { ok: true, message: "Reminder added." };
}

export async function completeReminderAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  const reminder = await db.reminder.findFirst({ where: { id, userId: user.id } });
  if (!reminder) return;

  const isCompleting = !reminder.completed;

  if (isCompleting && reminder.repeat !== "none") {
    const nextDate = nextOccurrence(reminder.remindAt, reminder.repeat);
    if (nextDate) {
      await db.reminder.create({
        data: {
          userId: user.id,
          title: reminder.title,
          notes: reminder.notes,
          remindAt: nextDate,
          repeat: reminder.repeat,
          source: reminder.source
        }
      });
    }
  }

  await db.reminder.update({
    where: { id: reminder.id },
    data: { 
      completed: !reminder.completed,
      completedAt: isCompleting ? new Date() : null
    }
  });
  revalidatePath("/reminders");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
}

export async function deleteReminderAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  await db.reminder.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/reminders");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
}
