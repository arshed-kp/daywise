import type { Metadata } from "next";
import { endOfMonth, endOfWeek, startOfMonth, startOfWeek } from "date-fns";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { CalendarClient } from "@/components/calendar/CalendarClient";

export const metadata: Metadata = {
  title: "Calendar"
};

export default async function CalendarPage({
  searchParams
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const now = new Date();

  let monthStart = startOfMonth(now);
  if (params.month && /^\d{4}-\d{2}$/.test(params.month)) {
    const [year, month] = params.month.split("-").map(Number);
    const candidate = new Date(year, month - 1, 1);
    if (!Number.isNaN(candidate.getTime())) {
      monthStart = startOfMonth(candidate);
    }
  }

  const monthEnd = endOfMonth(monthStart);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const [events, upcoming, reminders] = await Promise.all([
    db.event.findMany({
      where: {
        userId: user.id,
        start: { gte: gridStart, lte: gridEnd }
      },
      orderBy: { start: "asc" }
    }),
    db.event.findMany({
      where: { userId: user.id, start: { gte: now } },
      orderBy: { start: "asc" },
      take: 6
    }),
    db.reminder.findMany({
      where: {
        userId: user.id,
        remindAt: { gte: gridStart, lte: gridEnd }
      },
      orderBy: { remindAt: "asc" }
    })
  ]);

  return (
    <CalendarClient
      initialMonthStart={monthStart}
      initialEvents={events}
      upcomingEvents={upcoming}
      initialReminders={reminders}
    />
  );
}