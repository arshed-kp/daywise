"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";

export async function markAllInboxRead() {
  const user = await requireApiUser();
  if (!user) return;
  await db.inboxItem.updateMany({
    where: { userId: user.id, read: false },
    data: { read: true }
  });
  revalidatePath("/inbox");
}

export async function clearInfoInboxItems() {
  const user = await requireApiUser();
  if (!user) return;
  await db.inboxItem.deleteMany({
    where: { userId: user.id, type: "info" }
  });
  revalidatePath("/inbox");
  revalidatePath("/dashboard");
}