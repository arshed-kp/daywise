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
    repeat: formData.get("repeat") || "none",
    type: formData.get("type") || "other",
    remindBefore: formData.get("remindBefore") || "on-the-day",
    emailReminder: formData.get("emailReminder") === "on",
    snoozedUntil: formData.get("snoozedUntil") || undefined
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

export async function updateReminderAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const id = String(formData.get("id") || "");
  if (!id) return { ok: false, message: "Missing reminder." };

  const parsed = reminderSchema.safeParse({
    title: formData.get("title"),
    notes: formData.get("notes"),
    remindAt: formData.get("remindAt"),
    repeat: formData.get("repeat") || "none",
    type: formData.get("type") || "other",
    remindBefore: formData.get("remindBefore") || "on-the-day",
    emailReminder: formData.get("emailReminder") === "on",
    snoozedUntil: formData.get("snoozedUntil") || undefined
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the reminder fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  const existing = await db.reminder.findFirst({ where: { id, userId: user.id } });
  if (!existing) return { ok: false, message: "Reminder not found." };

  await db.reminder.update({
    where: { id: existing.id },
    data: {
      title: parsed.data.title,
      notes: parsed.data.notes,
      remindAt: parsed.data.remindAt,
      repeat: parsed.data.repeat,
      type: parsed.data.type,
      remindBefore: parsed.data.remindBefore,
      emailReminder: parsed.data.emailReminder,
      snoozedUntil: parsed.data.snoozedUntil ?? null,
      completed: false,
      completedAt: null
    }
  });

  revalidatePath("/reminders");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  return { ok: true, message: "Reminder updated." };
}

export async function snoozeReminderAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const id = String(formData.get("id") || "");
  const minutes = Number(formData.get("minutes") || "60");
  if (!id) return { ok: false, message: "Missing reminder." };

  const existing = await db.reminder.findFirst({ where: { id, userId: user.id } });
  if (!existing) return { ok: false, message: "Reminder not found." };

  const snoozedUntil = new Date(Date.now() + minutes * 60 * 1000);
  await db.reminder.update({
    where: { id: existing.id },
    data: { snoozedUntil, completed: false, completedAt: null }
  });

  revalidatePath("/reminders");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  return { ok: true, message: "Snoozed." };
}

export async function clearCompletedRemindersAction() {
  const user = await requireApiUser();
  if (!user) return;
  await db.reminder.deleteMany({ where: { userId: user.id, completed: true } });
  revalidatePath("/reminders");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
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
