"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";

export async function restoreInboxItem(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  await db.inboxItem.updateMany({
    where: { id, userId: user.id, status: { not: "pending" } },
    data: { status: "pending" }
  });

  revalidatePath("/inbox");
  revalidatePath("/dashboard");
}