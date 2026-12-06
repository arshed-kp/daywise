"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { noteSchema } from "@/lib/validators";
import type { ActionResult } from "@/lib/types";

export async function getNotesAction() {
  const user = await requireApiUser();
  if (!user) return [];
  return db.note.findMany({
    where: { userId: user.id },
    orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }]
  });
}

export async function createNoteAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const parsed = noteSchema.safeParse({
    title: formData.get("title"),
    content: formData.get("content"),
    pinned: formData.get("pinned") === "on",
    noteDate: formData.get("noteDate") || undefined,
    noteTime: formData.get("noteTime") || undefined,
    type: formData.get("type") || "general"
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
  revalidatePath("/calendar");
  return { ok: true, message: "Note saved." };
}

export async function updateNoteAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };
  const id = String(formData.get("id") || "");
  if (!id) return { ok: false, message: "Note not found." };

  const parsed = noteSchema.safeParse({
    title: formData.get("title"),
    content: formData.get("content"),
    pinned: formData.get("pinned") === "on",
    noteDate: formData.get("noteDate") || undefined,
    noteTime: formData.get("noteTime") || undefined,
    type: formData.get("type") || "general"
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the note fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  const result = await db.note.updateMany({
    where: { id, userId: user.id },
    data: parsed.data
  });
  if (result.count === 0) return { ok: false, message: "Note not found." };

  revalidatePath("/notes");
  revalidatePath("/calendar");
  return { ok: true, message: "Note updated." };
}

export async function toggleNotePinAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  const note = await db.note.findFirst({ where: { id, userId: user.id } });
  if (!note) return;

  await db.note.update({
    where: { id: note.id },
    data: { pinned: !note.pinned }
  });
  revalidatePath("/notes");
}

export async function deleteNoteAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  await db.note.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/notes");
  revalidatePath("/calendar");
}
