"use server";

import { revalidatePath } from "next/cache";
import { addDays, setHours, startOfDay } from "date-fns";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { safeJsonParse } from "@/lib/utils";

type ExpiryPayload = {
  documentId?: string;
  expiryDate?: string;
};

type TaskPayload = {
  taskId?: string;
  dueDate?: string;
};

export async function approveInboxItem(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  const item = await db.inboxItem.findFirst({ where: { id, userId: user.id } });
  if (!item || item.status !== "pending") return;

  if (item.kind === "document-expiry") {
    const payload = safeJsonParse<ExpiryPayload>(item.payload);
    if (payload?.documentId) {
      const document = await db.document.findFirst({
        where: { id: payload.documentId, userId: user.id }
      });
      if (document) {
        const expiry = document.expiryDate ?? new Date();
        const reminderDate = setHours(startOfDay(addDays(expiry, -7)), 9);
        const remindAt = reminderDate <= new Date() ? setHours(addDays(new Date(), 1), 9) : reminderDate;
        await db.reminder.create({
          data: {
            userId: user.id,
            title: `Document expiring: ${document.title}`,
            notes: `Review and renew this ${document.category.toLowerCase()} document.`,
            remindAt,
            repeat: "none",
            source: "inbox"
          }
        });
      }
    }
  }

  if (item.kind === "task-followup") {
    const payload = safeJsonParse<TaskPayload>(item.payload);
    if (payload?.taskId) {
      const task = await db.task.findFirst({
        where: { id: payload.taskId, userId: user.id }
      });
      if (task) {
        const target = task.dueDate ?? new Date();
        const remindAt =
          target <= new Date() ? setHours(addDays(new Date(), 1), 9) : setHours(startOfDay(target), 9);
        await db.reminder.create({
          data: {
            userId: user.id,
            title: `Task due: ${task.title}`,
            notes: task.description,
            remindAt,
            repeat: "none",
            source: "inbox"
          }
        });
      }
    }
  }

  await db.inboxItem.update({
    where: { id: item.id },
    data: { status: "approved" }
  });

  revalidatePath("/inbox");
  revalidatePath("/reminders");
  revalidatePath("/dashboard");
}

export async function dismissInboxItem(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  await db.inboxItem.updateMany({
    where: { id, userId: user.id, status: "pending" },
    data: { status: "dismissed" }
  });

  revalidatePath("/inbox");
  revalidatePath("/dashboard");
}
