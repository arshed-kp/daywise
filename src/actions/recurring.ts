"use server";

import { addDays, addMonths, addWeeks, addYears, endOfDay, startOfDay } from "date-fns";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";

function getNextDueDate(
  currentDate: Date,
  recurrence: string,
  originalDueDate?: Date | null
): Date | null {
  if (recurrence === "none" || !currentDate) return null;

  const baseDate = originalDueDate ?? currentDate;

  switch (recurrence) {
    case "daily":
      return addDays(baseDate, 1);
    case "weekly":
      return addWeeks(baseDate, 1);
    case "monthly":
      return addMonths(baseDate, 1);
    default:
      return null;
  }
}

function getNextRemindAt(currentDate: Date, repeat: string): Date | null {
  if (repeat === "none") return null;

  switch (repeat) {
    case "daily":
      return addDays(currentDate, 1);
    case "weekly":
      return addWeeks(currentDate, 1);
    case "monthly":
      return addMonths(currentDate, 1);
    case "yearly":
      return addYears(currentDate, 1);
    default:
      return null;
  }
}

export async function processRecurringTasksAction(): Promise<{ ok: boolean; message: string }> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Unauthorized" };

  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);

  const completedTasks = await db.task.findMany({
    where: {
      userId: user.id,
      completed: true,
      completedAt: { gte: todayStart, lte: todayEnd },
      recurrence: { not: "none" }
    },
    select: {
      id: true,
      title: true,
      description: true,
      category: true,
      priority: true,
      dueDate: true,
      recurrence: true,
      completed: true,
      completedAt: true,
      createdAt: true,
      updatedAt: true
    }
  });

  let created = 0;

  for (const task of completedTasks) {
    const nextDueDate = getNextDueDate(task.dueDate ?? now, task.recurrence, task.dueDate ?? undefined);
    if (!nextDueDate) continue;

    await db.task.create({
      data: {
        userId: user.id,
        title: task.title,
        description: task.description,
        category: task.category,
        priority: task.priority as "low" | "medium" | "high",
        dueDate: nextDueDate,
        recurrence: task.recurrence as "none" | "daily" | "weekly" | "monthly",
        completed: false
      }
    });
    created++;
  }

  return { ok: true, message: `Created ${created} recurring task${created === 1 ? "" : "s"}.` };
}

export async function processRecurringRemindersAction(): Promise<{ ok: boolean; message: string }> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Unauthorized" };

  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);

  const completedReminders = await db.reminder.findMany({
    where: {
      userId: user.id,
      completed: true,
      updatedAt: { gte: todayStart, lte: todayEnd },
      repeat: { not: "none" }
    },
    select: {
      id: true,
      title: true,
      notes: true,
      remindAt: true,
      repeat: true,
      completed: true,
      source: true,
      createdAt: true,
      updatedAt: true
    }
  });

  let created = 0;

  for (const reminder of completedReminders) {
    const nextRemindAt = getNextRemindAt(reminder.remindAt, reminder.repeat);
    if (!nextRemindAt) continue;

    await db.reminder.create({
      data: {
        userId: user.id,
        title: reminder.title,
        notes: reminder.notes,
        remindAt: nextRemindAt,
        repeat: reminder.repeat as "none" | "daily" | "weekly" | "monthly" | "yearly",
        completed: false,
        source: reminder.source
      }
    });
    created++;
  }

  return { ok: true, message: `Created ${created} recurring reminder${created === 1 ? "" : "s"}.` };
}

export async function processAllRecurringAction(): Promise<{ ok: boolean; message: string }> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Unauthorized" };

  const [tasksResult, remindersResult] = await Promise.all([
    processRecurringTasksAction(),
    processRecurringRemindersAction()
  ]);

  return {
    ok: tasksResult.ok && remindersResult.ok,
    message: `${tasksResult.message} ${remindersResult.message}`
  };
}