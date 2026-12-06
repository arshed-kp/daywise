import type { Metadata } from "next";
import { endOfMonth, endOfWeek, format, startOfMonth, startOfWeek } from "date-fns";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { CalendarClient } from "@/components/calendar/CalendarClient";
import { getInboxAlertDays } from "@/lib/inbox-feed";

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

  const [events, upcoming, reminders, notes] = await Promise.all([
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
    }),
    db.note.findMany({
      where: {
        userId: user.id,
        noteDate: { not: null }
      },
      orderBy: { noteDate: "asc" }
    })
  ]);

  const gridStartKey = format(gridStart, "yyyy-MM-dd");
  const gridEndKey = format(gridEnd, "yyyy-MM-dd");
  const notesInRange = notes.filter((n) => {
    if (!n.noteDate) return false;
    return n.noteDate >= gridStartKey && n.noteDate <= gridEndKey;
  });

  const alertDays = await getInboxAlertDays(user.id);

  return (
    <CalendarClient
      initialMonthStart={monthStart}
      initialEvents={events}
      upcomingEvents={upcoming}
      initialReminders={reminders}
      initialNotes={notesInRange}
      alertDays={alertDays}
    />
  );
}