import { db } from "@/lib/db";

export type NotificationSettings = {
  alerts: boolean;
  documentExpiry: boolean;
  dailySummary: boolean;
  suggestions: boolean;
  weeklyReview: boolean;
  quietStart: string;
  quietEnd: string;
  summaryTime: string;
};

export const defaultNotificationSettings: NotificationSettings = {
  alerts: true,
  documentExpiry: true,
  dailySummary: true,
  suggestions: true,
  weeklyReview: true,
  quietStart: "22:00",
  quietEnd: "07:00",
  summaryTime: "08:00"
};

export async function getNotificationSettings(
  userId: string
): Promise<NotificationSettings> {
  const row = await db.notificationSettings.findUnique({ where: { userId } });
  if (!row) return { ...defaultNotificationSettings };
  return {
    alerts: row.alerts,
    documentExpiry: row.documentExpiry,
    dailySummary: row.dailySummary,
    suggestions: row.suggestions,
    weeklyReview: row.weeklyReview,
    quietStart: row.quietStart,
    quietEnd: row.quietEnd,
    summaryTime: row.summaryTime
  };
}

export function isWithinQuietHours(settings: NotificationSettings, at = new Date()): boolean {
  const toMinutes = (value: string) => {
    const [h, m] = value.split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const cur = at.getHours() * 60 + at.getMinutes();
  const start = toMinutes(settings.quietStart);
  const end = toMinutes(settings.quietEnd);
  if (start === end) return false;
  if (start < end) return cur >= start && cur < end;
  return cur >= start || cur < end;
}