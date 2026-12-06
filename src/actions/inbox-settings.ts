"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import type { NotificationSettings } from "@/lib/notification-settings";

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function updateNotificationSettings(input: NotificationSettings) {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  if (!timePattern.test(input.quietStart) || !timePattern.test(input.quietEnd) || !timePattern.test(input.summaryTime)) {
    return { ok: false, message: "Please use a valid time." };
  }

  const data = {
    alerts: !!input.alerts,
    documentExpiry: !!input.documentExpiry,
    dailySummary: !!input.dailySummary,
    suggestions: !!input.suggestions,
    weeklyReview: !!input.weeklyReview,
    quietStart: input.quietStart,
    quietEnd: input.quietEnd,
    summaryTime: input.summaryTime
  };

  await db.notificationSettings.upsert({
    where: { userId: user.id },
    update: data,
    create: { userId: user.id, ...data }
  });

  revalidatePath("/inbox");
  return { ok: true, message: "Saved." };
}