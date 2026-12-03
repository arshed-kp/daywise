"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { nextOccurrence } from "@/lib/dates";
import { taskSchema } from "@/lib/validators";
import type { ActionResult } from "@/lib/types";

export async function createTaskAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const parsed = taskSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    category: formData.get("category"),
    priority: formData.get("priority") || "medium",
    dueDate: formData.get("dueDate"),
    recurrence: formData.get("recurrence") || "none"
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the task fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  await db.task.create({ data: { userId: user.id, ...parsed.data } });
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  return { ok: true, message: "Task added." };
}

export async function toggleTaskAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  const task = await db.task.findFirst({ where: { id, userId: user.id } });
  if (!task) return;

  const completing = !task.completed;
  if (completing && task.recurrence !== "none" && task.dueDate) {
    const nextDate = nextOccurrence(task.dueDate, task.recurrence);
    if (nextDate) {
      await db.task.create({
        data: {
          userId: user.id,
          title: task.title,
          description: task.description,
          category: task.category,
          priority: task.priority,
          dueDate: nextDate,
          recurrence: task.recurrence
        }
      });
    }
  }

  await db.task.update({
    where: { id: task.id },
    data: {
      completed: completing,
      completedAt: completing ? new Date() : null
    }
  });

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
}

export async function deleteTaskAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  await db.task.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
}

export async function updateTaskAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };
  const id = String(formData.get("id") || "");
  if (!id) return { ok: false, message: "Task not found." };

  const parsed = taskSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    category: formData.get("category"),
    priority: formData.get("priority") || "medium",
    dueDate: formData.get("dueDate"),
    recurrence: formData.get("recurrence") || "none"
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the task fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  const result = await db.task.updateMany({
    where: { id, userId: user.id },
    data: parsed.data
  });

  if (result.count === 0) return { ok: false, message: "Task not found." };

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  return { ok: true, message: "Task updated." };
}
