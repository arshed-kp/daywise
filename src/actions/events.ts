"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { eventSchema } from "@/lib/validators";
import type { ActionResult } from "@/lib/types";

export async function createEventAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const parsed = eventSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    location: formData.get("location"),
    start: formData.get("start"),
    end: formData.get("end"),
    allDay: formData.get("allDay") === "on",
    color: formData.get("color") || "blue"
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the event fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  await db.event.create({ data: { userId: user.id, ...parsed.data } });
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  return { ok: true, message: "Event added." };
}

export async function updateEventAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const id = String(formData.get("id") || "");
  if (!id) return { ok: false, message: "Missing event id." };

  const parsed = eventSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    location: formData.get("location"),
    start: formData.get("start"),
    end: formData.get("end"),
    allDay: formData.get("allDay") === "on",
    color: formData.get("color") || "blue"
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the event fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  const existing = await db.event.findFirst({ where: { id, userId: user.id } });
  if (!existing) return { ok: false, message: "Event not found." };

  await db.event.update({
    where: { id: existing.id },
    data: parsed.data
  });

  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  return { ok: true, message: "Event updated." };
}

export async function deleteEventAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  const event = await db.event.findFirst({ where: { id, userId: user.id } });
  if (!event) return;

  await db.event.delete({ where: { id: event.id } });
  await db.familyShare.deleteMany({
    where: { resourceType: "event", resourceId: event.id }
  });
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  revalidatePath("/family");
}
