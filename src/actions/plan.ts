"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { formatPlanTime, parsePlanInput } from "@/lib/plan-time";
import type { ActionResult } from "@/lib/types";

function revalidatePlan() {
  revalidatePath("/notes");
  revalidatePath("/inbox");
  revalidatePath("/dashboard");
}

export async function getPlanItemsAction(date: string) {
  const user = await requireApiUser();
  if (!user) return [];
  return db.planItem.findMany({
    where: { userId: user.id, date },
    orderBy: { time: "asc" }
  });
}

export async function createPlanItemAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const raw = String(formData.get("text") || "");
  const date = String(formData.get("date") || "");
  const format = String(formData.get("format") || "12h") as "12h" | "24h";

  if (!date) return { ok: false, message: "Pick a day first." };

  const parsed = parsePlanInput(raw);
  if (!parsed) {
    return {
      ok: false,
      message: "Try “10 am meeting”, “12:30 result” or “3pm coffee”."
    };
  }

  const inbox = await db.inboxItem.create({
    data: {
      userId: user.id,
      kind: "plan",
      title: `${formatPlanTime(parsed.time, format)} - ${parsed.title}`,
      detail: "From Today's plan",
      status: "pending"
    }
  });

  await db.planItem.create({
    data: {
      userId: user.id,
      date,
      time: parsed.time,
      title: parsed.title,
      inboxId: inbox.id
    }
  });

  revalidatePlan();
  return { ok: true, message: "Added to plan and inbox." };
}

export async function togglePlanItemAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  const item = await db.planItem.findFirst({ where: { id, userId: user.id } });
  if (!item) return;

  const done = !item.done;
  await db.planItem.update({ where: { id: item.id }, data: { done } });

  if (item.inboxId) {
    await db.inboxItem.updateMany({
      where: { id: item.inboxId, userId: user.id },
      data: { status: done ? "approved" : "pending" }
    });
  }

  revalidatePlan();
}

export async function updatePlanItemAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const id = String(formData.get("id") || "");
  const raw = String(formData.get("text") || "");
  const format = String(formData.get("format") || "12h") as "12h" | "24h";
  if (!id) return { ok: false, message: "Missing item." };

  const parsed = parsePlanInput(raw);
  if (!parsed) {
    return { ok: false, message: "Try “10 am meeting” or “15:00 coffee”." };
  }

  const item = await db.planItem.findFirst({ where: { id, userId: user.id } });
  if (!item) return { ok: false, message: "Item not found." };

  await db.planItem.update({
    where: { id: item.id },
    data: { time: parsed.time, title: parsed.title }
  });

  if (item.inboxId) {
    await db.inboxItem.updateMany({
      where: { id: item.inboxId, userId: user.id },
      data: { title: `${formatPlanTime(parsed.time, format)} - ${parsed.title}` }
    });
  }

  revalidatePlan();
  return { ok: true, message: "Updated." };
}

export async function deletePlanItemAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  const item = await db.planItem.findFirst({ where: { id, userId: user.id } });
  if (!item) return;

  if (item.inboxId) {
    await db.inboxItem.deleteMany({ where: { id: item.inboxId, userId: user.id } });
  }
  await db.planItem.deleteMany({ where: { id: item.id, userId: user.id } });

  revalidatePlan();
}