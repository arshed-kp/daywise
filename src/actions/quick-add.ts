"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { documentMetaSchema, expenseSchema, incomeSchema, noteSchema, reminderSchema, taskSchema } from "@/lib/validators";
import { extractDocumentText } from "@/lib/extract-text";
import { saveUploadedFile } from "@/lib/storage";

export type ActionResult = {
  ok: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

export async function quickAddAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const kind = String(formData.get("kind") || "");

  try {
    if (kind === "task") {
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

    if (kind === "reminder") {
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
      return { ok: true, message: "Reminder added." };
    }

    if (kind === "note") {
      const parsed = noteSchema.safeParse({
        title: formData.get("title"),
        content: formData.get("content"),
        pinned: false
      });
      if (!parsed.success) {
        return {
          ok: false,
          message: "Check the note fields.",
          fieldErrors: parsed.error.flatten().fieldErrors
        };
      }
      await db.note.create({ data: { userId: user.id, ...parsed.data } });
      revalidatePath("/notes");
      return { ok: true, message: "Note saved." };
    }

    if (kind === "expense") {
      const parsed = expenseSchema.safeParse({
        title: formData.get("title"),
        amount: formData.get("amount"),
        category: formData.get("category") || "Other",
        date: formData.get("date"),
        notes: formData.get("notes")
      });
      if (!parsed.success) {
        return {
          ok: false,
          message: "Check the expense fields.",
          fieldErrors: parsed.error.flatten().fieldErrors
        };
      }
      await db.expense.create({ data: { userId: user.id, ...parsed.data } });
      revalidatePath("/money");
      revalidatePath("/dashboard");
      return { ok: true, message: "Expense recorded." };
    }

    if (kind === "income") {
      const parsed = incomeSchema.safeParse({
        title: formData.get("title"),
        amount: formData.get("amount"),
        category: formData.get("category") || "Salary",
        date: formData.get("date"),
        notes: formData.get("notes")
      });
      if (!parsed.success) {
        return {
          ok: false,
          message: "Check the income fields.",
          fieldErrors: parsed.error.flatten().fieldErrors
        };
      }
      await db.income.create({ data: { userId: user.id, ...parsed.data } });
      revalidatePath("/money");
      revalidatePath("/dashboard");
      return { ok: true, message: "Income recorded." };
    }

    if (kind === "document") {
      const parsed = documentMetaSchema.safeParse({
        title: formData.get("title"),
        category: formData.get("category") || "Other",
        expiryDate: formData.get("expiryDate"),
        tags: formData.get("tags")
      });
      if (!parsed.success) {
        return {
          ok: false,
          message: "Check the document fields.",
          fieldErrors: parsed.error.flatten().fieldErrors
        };
      }

      const file = formData.get("file");
      if (!(file instanceof File)) {
        return { ok: false, message: "Choose a document file." };
      }

      const stored = await saveUploadedFile(file, user.id);
      const textContent = await extractDocumentText(stored.storagePath, stored.mimeType);
      const document = await db.document.create({
        data: {
          userId: user.id,
          title: parsed.data.title,
          category: parsed.data.category,
          expiryDate: parsed.data.expiryDate,
          tags: parsed.data.tags,
          ...stored,
          textContent
        }
      });

      await db.inboxItem.create({
        data: {
          userId: user.id,
          kind: "document",
          title: `Review document: ${document.title}`,
          detail: textContent
            ? "Text was extracted. Confirm the details and set an expiry reminder if needed."
            : "Open the document to preview it and add extracted text or an expiry reminder.",
          payload: JSON.stringify({ documentId: document.id })
        }
      });

      revalidatePath("/documents");
      revalidatePath("/inbox");
      revalidatePath("/dashboard");
      return { ok: true, message: "Document uploaded." };
    }

    return { ok: false, message: "Choose what you want to add." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not save this item."
    };
  }
}
