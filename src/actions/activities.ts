"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { activitySchema } from "@/lib/validators";
import type { ActionResult } from "@/lib/types";

function activityPaths(id?: string) {
  revalidatePath("/today");
  revalidatePath("/progress");
  if (id) revalidatePath(`/today/activity/${id}`);
}

export async function createActivityAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const parsed = activitySchema.safeParse({
    name: formData.get("name"),
    category: formData.get("category") || "Custom",
    duration: formData.get("duration") ? Number(formData.get("duration")) : undefined,
    startedAt: formData.get("startedAt") ? new Date(String(formData.get("startedAt"))) : undefined,
    endedAt: formData.get("endedAt") ? new Date(String(formData.get("endedAt"))) : undefined,
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the activity fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  await db.activity.create({ data: { userId: user.id, ...parsed.data } });
  activityPaths();
  return { ok: true, message: "Activity logged." };
}

export async function updateActivityAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };
  const id = String(formData.get("id") || "");
  if (!id) return { ok: false, message: "Activity not found." };

  const parsed = activitySchema.safeParse({
    name: formData.get("name"),
    category: formData.get("category") || "Custom",
    duration: formData.get("duration") ? Number(formData.get("duration")) : undefined,
    startedAt: formData.get("startedAt") ? new Date(String(formData.get("startedAt"))) : undefined,
    endedAt: formData.get("endedAt") ? new Date(String(formData.get("endedAt"))) : undefined,
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the activity fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const result = await db.activity.updateMany({
    where: { id, userId: user.id },
    data: parsed.data,
  });

  if (result.count === 0) return { ok: false, message: "Activity not found." };

  activityPaths(id);
  return { ok: true, message: "Activity updated." };
}

export async function deleteActivityAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  await db.activity.deleteMany({ where: { id, userId: user.id } });
  activityPaths(id);
}

export async function duplicateActivityAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };
  const id = String(formData.get("id") || "");
  if (!id) return { ok: false, message: "Activity not found." };

  const original = await db.activity.findFirst({ where: { id, userId: user.id } });
  if (!original) return { ok: false, message: "Activity not found." };

  await db.activity.create({
    data: {
      userId: user.id,
      name: original.name,
      category: original.category,
      duration: original.duration,
      startedAt: new Date(),
      endedAt: original.endedAt ? new Date(new Date().getTime() + (original.endedAt.getTime() - original.startedAt.getTime())) : null,
      notes: original.notes,
    },
  });

  activityPaths();
  return { ok: true, message: "Activity repeated for today." };
}