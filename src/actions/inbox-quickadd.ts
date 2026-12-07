"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";

export async function createFromQuickAdd(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const title = String(formData.get("title") || "").trim();
  const date = String(formData.get("date") || "");
  const time = String(formData.get("time") || "09:00");
  const kind = String(formData.get("kind") || "reminder");

  if (!title) return { ok: false, message: "Please type what you want to add." };
  if (!date) return { ok: false, message: "Please pick a day." };

  const when = new Date(`${date}T${time}:00`);

  if (kind === "event") {
    await db.event.create({
      data: {
        userId: user.id,
        title,
        start: when,
        end: new Date(when.getTime() + 60 * 60 * 1000),
        allDay: false,
        color: "blue"
      }
    });
  } else {
    await db.reminder.create({
      data: {
        userId: user.id,
        title,
        remindAt: when,
        repeat: "none",
        source: "manual"
      }
    });
  }

  revalidatePath("/inbox");
  revalidatePath("/calendar");
  revalidatePath("/reminders");
  return { ok: true, message: "Added." };
}