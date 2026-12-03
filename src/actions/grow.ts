"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { growActivitySchema, growSkillSchema } from "@/lib/validators";
import type { ActionResult } from "@/lib/types";

function revalidateGrow() {
  revalidatePath("/grow");
  revalidatePath("/dashboard");
}

export async function createGrowSkillAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const parsed = growSkillSchema.safeParse({
    title: formData.get("title"),
    category: formData.get("category") || "Skill",
    description: formData.get("description"),
    dailyMinutes: formData.get("dailyMinutes") || 20
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the skill fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  await db.growSkill.create({ data: { userId: user.id, ...parsed.data } });
  revalidateGrow();
  return { ok: true, message: "Skill added." };
}

export async function updateGrowSkillAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };
  const id = String(formData.get("id") || "");
  if (!id) return { ok: false, message: "Skill not found." };

  const parsed = growSkillSchema.safeParse({
    title: formData.get("title"),
    category: formData.get("category") || "Skill",
    description: formData.get("description"),
    dailyMinutes: formData.get("dailyMinutes") || 20
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the skill fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  const result = await db.growSkill.updateMany({
    where: { id, userId: user.id },
    data: parsed.data
  });
  if (result.count === 0) return { ok: false, message: "Skill not found." };

  revalidateGrow();
  return { ok: true, message: "Skill updated." };
}

export async function toggleGrowSkillAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  const skill = await db.growSkill.findFirst({ where: { id, userId: user.id } });
  if (!skill) return;

  await db.growSkill.update({
    where: { id: skill.id },
    data: { active: !skill.active }
  });
  revalidateGrow();
}

export async function logGrowActivityAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const parsed = growActivitySchema.safeParse({
    skillId: formData.get("skillId"),
    title: formData.get("title"),
    notes: formData.get("notes"),
    minutes: formData.get("minutes") || 20,
    date: formData.get("date")
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the learning log fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  const skill = await db.growSkill.findFirst({
    where: { id: parsed.data.skillId, userId: user.id }
  });
  if (!skill) return { ok: false, message: "Skill not found." };

  await db.growActivity.create({
    data: {
      userId: user.id,
      skillId: skill.id,
      title: parsed.data.title,
      notes: parsed.data.notes,
      minutes: parsed.data.minutes,
      date: parsed.data.date
    }
  });

  revalidateGrow();
  return { ok: true, message: "Learning session logged." };
}

export async function deleteGrowActivityAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  await db.growActivity.deleteMany({ where: { id, userId: user.id } });
  revalidateGrow();
}

export async function deleteGrowSkillAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  await db.growSkill.deleteMany({ where: { id, userId: user.id } });
  revalidateGrow();
}
