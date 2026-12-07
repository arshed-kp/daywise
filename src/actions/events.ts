"use server";

import { revalidatePath } from "next/cache";
import { format } from "date-fns";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { eventSchema } from "@/lib/validators";
import type { ActionResult } from "@/lib/types";

function resolveEventDateTime(data: { 
  start?: Date | null; 
  end?: Date | null; 
  startTime?: string | null; 
  endTime?: string | null; 
  endDate?: string | null;
  allDay: boolean; 
  date?: string | null 
}) {
  const { start, end, startTime, endTime, endDate, allDay, date } = data;
  let resolvedStart: Date | null = start ?? null;
  let resolvedEnd: Date | null = end ?? null;

  // If no datetime provided but we have date + times, construct them
  if (!resolvedStart && date && startTime) {
    resolvedStart = new Date(`${date}T${startTime}:00`);
  }

  // Determine which date to use for end time
  const effectiveEndDate = endDate || date;

  if (!resolvedEnd && effectiveEndDate && endTime) {
    resolvedEnd = new Date(`${effectiveEndDate}T${endTime}:00`);
  }

  // If still no start but date provided (date-only event)
  if (!resolvedStart && date) {
    const base = new Date(`${date}T00:00:00`);
    resolvedStart = allDay ? base : new Date(base.getTime() + 9 * 60 * 60 * 1000);
  }

  if (allDay && resolvedStart) {
    const startOfDay = new Date(resolvedStart);
    startOfDay.setHours(0, 0, 0, 0);
    resolvedStart = startOfDay;
    const endOfDay = new Date(resolvedStart);
    endOfDay.setHours(23, 59, 59, 999);
    resolvedEnd = endOfDay;
  } else if (!resolvedEnd && resolvedStart) {
    // If endDate is provided and different from start date, use endDate at endTime or end of day
    if (endDate && endDate !== date) {
      const base = new Date(`${endDate}T00:00:00`);
      resolvedEnd = endTime ? new Date(`${endDate}T${endTime}:00`) : new Date(base.getTime() + 23 * 60 * 60 * 1000 + 59 * 60 * 1000 + 999);
    } else {
      resolvedEnd = new Date(resolvedStart.getTime() + 60 * 60 * 1000);
    }
  }

  return { start: resolvedStart, end: resolvedEnd };
}

export async function createEventAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const rawDate = String(formData.get("date") || "");
  const rawEndDate = String(formData.get("endDate") || "");
  const rawAllDay = formData.get("allDay") === "on";
  const startTime = String(formData.get("startTime") || "");
  const endTime = String(formData.get("endTime") || "");

  const parsed = eventSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    location: formData.get("location"),
    start: formData.get("start"),
    end: formData.get("end"),
    allDay: rawAllDay,
    color: formData.get("color") || "blue"
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the event fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  const { start, end } = resolveEventDateTime({ ...parsed.data, date: rawDate, endDate: rawEndDate || undefined, allDay: rawAllDay, startTime: startTime || undefined, endTime: endTime || undefined });

  await db.event.create({ data: { userId: user.id, ...parsed.data, start: start!, end } });
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  return { ok: true, message: "Event added." };
}

export async function updateEventAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const id = String(formData.get("id") || "");
  if (!id) return { ok: false, message: "Missing event id." };

  const rawDate = String(formData.get("date") || "");
  const rawEndDate = String(formData.get("endDate") || "");
  const rawAllDay = formData.get("allDay") === "on";
  const startTime = String(formData.get("startTime") || "");
  const endTime = String(formData.get("endTime") || "");

  const parsed = eventSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    location: formData.get("location"),
    start: formData.get("start"),
    end: formData.get("end"),
    allDay: rawAllDay,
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

  const { start, end } = resolveEventDateTime({ ...parsed.data, date: rawDate || format(existing.start, "yyyy-MM-dd"), endDate: rawEndDate || undefined, allDay: rawAllDay, startTime: startTime || undefined, endTime: endTime || undefined });

  await db.event.update({
    where: { id: existing.id },
    data: { ...parsed.data, start: start!, end }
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
