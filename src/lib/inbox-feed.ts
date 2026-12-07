import { cache } from "react";
import {
  addDays,
  addWeeks,
  endOfDay,
  format,
  isSunday,
  isTomorrow,
  isToday,
  startOfDay
} from "date-fns";
import { db } from "@/lib/db";

export type InboxType = "alert" | "soon" | "today" | "suggestion" | "info" | "done";
export type InboxGroup = "urgent" | "today" | "soon" | "earlier" | "done";

export type InboxAction =
  | { kind: "approve"; id: string }
  | { kind: "dismiss"; id: string }
  | { kind: "restore"; id: string }
  | { kind: "complete-reminder"; id: string }
  | { kind: "overdue-done" }
  | { kind: "overdue-tomorrow" }
  | { kind: "doc-reminder"; id: string }
  | { kind: "plan-move-today" }
  | { kind: "link"; href: string };

export type InboxFeedItem = {
  id: string;
  type: InboxType;
  title: string;
  why: string;
  time: string;
  sortAt: number;
  group: InboxGroup;
  needsAction: boolean;
  dateKey?: string;
  read?: boolean;
  source: { label: string; href: string };
  main: { label: string; action: InboxAction };
  actions?: { label: string; action: InboxAction }[];
};

const DAY = 24 * 60 * 60 * 1000;

function daysFromNow(date: Date): number {
  return Math.round(
    (startOfDay(date).getTime() - startOfDay(new Date()).getTime()) / DAY
  );
}

function timeLabel(date: Date): string {
  if (isToday(date)) return `Today ${date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
  if (isTomorrow(date)) return `Tomorrow ${date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
  const d = daysFromNow(date);
  if (d < 0) return `${Math.abs(d)} day${Math.abs(d) === 1 ? "" : "s"} late`;
  if (d <= 7) return date.toLocaleDateString([], { weekday: "short", hour: "numeric", minute: "2-digit" });
  return date.toLocaleDateString([], { day: "numeric", month: "short" });
}

export const buildInboxFeed = cache(async function buildInboxFeed(
  userId: string
): Promise<InboxFeedItem[]> {
  const now = new Date();
  const todayStart = startOfDay(now);
  const tomorrowStart = startOfDay(addDays(now, 1));
  const yesterdayKey = format(addDays(now, -1), "yyyy-MM-dd");
  const todayKey = format(now, "yyyy-MM-dd");
  const docWindowEnd = endOfDay(addDays(now, 30));

  const [reminders, tasks, events, documents, notes, planItems, inboxItems] = await Promise.all([
    db.reminder.findMany({
      where: { userId, completed: false },
      orderBy: { remindAt: "asc" },
      take: 60
    }),
    db.task.findMany({
      where: { userId, completed: false, dueDate: { not: null } },
      orderBy: { dueDate: "asc" },
      take: 60
    }),
    db.event.findMany({
      where: { userId, start: { gte: todayStart } },
      orderBy: { start: "asc" },
      take: 60
    }),
    db.document.findMany({
      where: { userId, expiryDate: { not: null, lte: docWindowEnd } },
      orderBy: { expiryDate: "asc" },
      take: 30
    }),
    db.note.findMany({
      where: { userId, noteDate: { not: null } },
      orderBy: { noteDate: "asc" },
      take: 40
    }),
    db.planItem.findMany({
      where: { userId, date: yesterdayKey, done: false },
      orderBy: { time: "asc" }
    }),
    db.inboxItem.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 60
    })
  ]);

  const items: InboxFeedItem[] = [];
  const overdueReminders: typeof reminders = [];

  for (const r of reminders) {
    const d = daysFromNow(r.remindAt);
    if (d < 0) {
      overdueReminders.push(r);
      continue;
    }
    const type: InboxType = d === 0 ? "today" : d === 1 ? "soon" : "info";
    const group: InboxGroup = d === 0 ? "today" : "soon";
    items.push({
      id: `rem-${r.id}`,
      type,
      title: r.title,
      why: d === 0 ? "This reminder is due today." : "This reminder is due tomorrow.",
      time: timeLabel(r.remindAt),
      sortAt: new Date(r.remindAt).getTime(),
      group,
      needsAction: false,
      dateKey: format(r.remindAt, "yyyy-MM-dd"),
      source: { label: "Open reminders", href: "/reminders" },
      main: { label: "Done", action: { kind: "complete-reminder", id: r.id } }
    });
  }

  if (overdueReminders.length > 0) {
    const n = overdueReminders.length;
    items.push({
      id: "overdue-reminders",
      type: "alert",
      title: `You have ${n} overdue reminder${n === 1 ? "" : "s"}`,
      why: "These reminders are past their time. You can clear them in one go.",
      time: "Overdue",
      sortAt: new Date(overdueReminders[0].remindAt).getTime(),
      group: "urgent",
      needsAction: true,
      source: { label: "Open reminders", href: "/reminders" },
      main: { label: "Review one by one", action: { kind: "link", href: "/reminders" } },
      actions: [
        { label: "Mark all done", action: { kind: "overdue-done" } },
        { label: "Move to tomorrow", action: { kind: "overdue-tomorrow" } }
      ]
    });
  }

  for (const t of tasks) {
    if (!t.dueDate) continue;
    const d = daysFromNow(t.dueDate);
    if (d > 1) continue;
    const type: InboxType = d < 0 ? "alert" : d === 0 ? "today" : "soon";
    const group: InboxGroup = d < 0 ? "urgent" : d === 0 ? "today" : "soon";
    items.push({
      id: `task-${t.id}`,
      type,
      title: t.title,
      why: d < 0 ? "This task is overdue." : d === 0 ? "This task is due today." : "This task is due tomorrow.",
      time: timeLabel(t.dueDate),
      sortAt: new Date(t.dueDate).getTime(),
      group,
      needsAction: type === "alert",
      dateKey: format(t.dueDate, "yyyy-MM-dd"),
      source: { label: "Open tasks", href: "/tasks" },
      main: { label: "Open", action: { kind: "link", href: "/tasks" } }
    });
  }

  const minutesTo = (e: (typeof events)[number]) =>
    Math.round((new Date(e.start).getTime() - now.getTime()) / 60000);

  for (const e of events) {
    const d = daysFromNow(e.start);
    if (d > 1) continue;
    const mins = minutesTo(e);
    const isMeetingSoon = mins >= 0 && mins <= 30;
    const type: InboxType = isMeetingSoon ? "soon" : d === 0 ? "today" : "soon";
    const group: InboxGroup = "today";
    items.push({
      id: `event-${e.id}`,
      type,
      title: e.title,
      why: isMeetingSoon
        ? `Starts in ${mins} minute${mins === 1 ? "" : "s"}.`
        : d === 0
          ? "This is on your calendar today."
          : "This is on your calendar tomorrow.",
      time: timeLabel(e.start),
      sortAt: new Date(e.start).getTime(),
      group,
      needsAction: false,
      dateKey: format(e.start, "yyyy-MM-dd"),
      source: { label: "Open calendar", href: `/calendar?month=${format(e.start, "yyyy-MM")}` },
      main: { label: "Open", action: { kind: "link", href: `/calendar?month=${format(e.start, "yyyy-MM")}` } }
    });
  }

  // Time conflict warning (suggestion only)
  const byStart = new Map<string, number>();
  for (const e of events) {
    const key = format(e.start, "yyyy-MM-dd HH:mm");
    byStart.set(key, (byStart.get(key) ?? 0) + 1);
  }
  const conflict = [...byStart.entries()].find(([, count]) => count > 1);
  if (conflict) {
    const [key, count] = conflict;
    items.push({
      id: "conflict-warning",
      type: "info",
      title: `You have ${count} events at ${key.split(" ")[1]}`,
      why: "Two events overlap. This is just a heads-up.",
      time: key.split(" ")[0],
      sortAt: now.getTime(),
      group: "today",
      needsAction: false,
      source: { label: "Open calendar", href: "/calendar" },
      main: { label: "Open", action: { kind: "link", href: "/calendar" } }
    });
  }

  for (const doc of documents) {
    if (!doc.expiryDate) continue;
    const d = daysFromNow(doc.expiryDate);
    if (d > 30) continue;
    const type: InboxType = d < 0 ? "alert" : d <= 7 ? "soon" : "info";
    const group: InboxGroup = d < 0 ? "urgent" : d <= 1 ? "today" : "soon";
    items.push({
      id: `doc-${doc.id}`,
      type,
      title: `Document expiring: ${doc.title}`,
      why: d < 0 ? "This document has expired." : "This document expires soon.",
      time: timeLabel(doc.expiryDate),
      sortAt: new Date(doc.expiryDate).getTime(),
      group,
      needsAction: type === "alert",
      dateKey: format(doc.expiryDate, "yyyy-MM-dd"),
      source: { label: "Open document", href: `/documents/${doc.id}` },
      main: { label: "Set reminder", action: { kind: "doc-reminder", id: doc.id } }
    });
  }

  for (const n of notes) {
    if (!n.noteDate) continue;
    const date = new Date(`${n.noteDate}T00:00:00`);
    if (Number.isNaN(date.getTime())) continue;
    const d = daysFromNow(date);
    if (d > 1) continue;
    items.push({
      id: `note-${n.id}`,
      type: d === 0 ? "today" : "soon",
      title: n.title,
      why: d === 0 ? "You planned this note for today." : "You planned this note for tomorrow.",
      time: timeLabel(date),
      sortAt: date.getTime(),
      group: d === 0 ? "today" : "soon",
      needsAction: false,
      dateKey: n.noteDate,
      source: { label: "Open notes", href: "/notes" },
      main: { label: "Open", action: { kind: "link", href: "/notes" } }
    });
  }

  if (planItems.length > 0) {
    const n = planItems.length;
    items.push({
      id: "plan-yesterday",
      type: "today",
      title: `${n} to-do item${n === 1 ? "" : "s"} from yesterday`,
      why: "These were not finished yesterday.",
      time: "Yesterday",
      sortAt: now.getTime(),
      group: "today",
      needsAction: false,
      dateKey: yesterdayKey,
      source: { label: "Open notes", href: "/notes" },
      main: { label: "Move to today", action: { kind: "plan-move-today" } }
    });
  }

  // Busy-day warning
  const tomorrowCount =
    events.filter((e) => isTomorrow(new Date(e.start))).length +
    reminders.filter((r) => isTomorrow(new Date(r.remindAt))).length;
  if (tomorrowCount >= 6) {
    items.push({
      id: "busy-tomorrow",
      type: "info",
      title: `Tomorrow has ${tomorrowCount} items`,
      why: "Want to review your day before it starts?",
      time: "Tomorrow",
      sortAt: now.getTime(),
      group: "soon",
      needsAction: false,
      source: { label: "Open calendar", href: `/calendar?month=${format(tomorrowStart, "yyyy-MM")}` },
      main: { label: "Review", action: { kind: "link", href: `/calendar?month=${format(tomorrowStart, "yyyy-MM")}` } }
    });
  }

  // Weekly review card (Sunday evening)
  if (isSunday(now) && now.getHours() >= 17) {
    const weekEnd = endOfDay(addDays(now, 7));
    const nextEvents = events.filter(
      (e) => new Date(e.start) > now && new Date(e.start) <= weekEnd
    ).length;
    const nextDeadlines = tasks.filter(
      (t) => t.dueDate && new Date(t.dueDate) > now && new Date(t.dueDate) <= weekEnd
    ).length;
    items.push({
      id: "weekly-review",
      type: "info",
      title: `Next week: ${nextEvents} event${nextEvents === 1 ? "" : "s"}, ${nextDeadlines} deadline${nextDeadlines === 1 ? "" : "s"}`,
      why: "A quick look at the week ahead.",
      time: "This week",
      sortAt: now.getTime() + 1,
      group: "soon",
      needsAction: false,
      source: { label: "Open calendar", href: `/calendar?month=${format(addWeeks(now, 1), "yyyy-MM")}` },
      main: { label: "Open Calendar", action: { kind: "link", href: `/calendar?month=${format(addWeeks(now, 1), "yyyy-MM")}` } }
    });
  }

  for (const item of inboxItems) {
    if (item.status === "pending") {
      items.push({
        id: `inbox-${item.id}`,
        type: "suggestion",
        title: item.title,
        why: item.detail ?? "A suggested action for you to review.",
        time: item.createdAt.toLocaleDateString([], { day: "numeric", month: "short" }),
        sortAt: new Date(item.createdAt).getTime(),
        group: "today",
        needsAction: true,
        read: item.read,
        source: { label: "Open inbox", href: "/inbox" },
        main: { label: "Approve", action: { kind: "approve", id: item.id } }
      });
    } else {
      items.push({
        id: `inbox-${item.id}`,
        type: "done",
        title: item.title,
        why: `Reviewed · ${item.status}.`,
        time: item.updatedAt.toLocaleDateString([], { day: "numeric", month: "short" }),
        sortAt: new Date(item.updatedAt).getTime(),
        group: "done",
        needsAction: false,
        source: { label: "Open inbox", href: "/inbox" },
        main: { label: "Restore", action: { kind: "restore", id: item.id } }
      });
    }
  }

  void todayKey;
  return items.sort((a, b) => a.sortAt - b.sortAt);
});

export const countInboxNeedsAction = cache(async function countInboxNeedsAction(
  userId: string
): Promise<number> {
  const feed = await buildInboxFeed(userId);
  return feed.filter((i) => i.needsAction).length;
});

export const getInboxAlertDays = cache(async function getInboxAlertDays(
  userId: string
): Promise<string[]> {
  const feed = await buildInboxFeed(userId);
  const days = new Set<string>();
  for (const item of feed) {
    if (item.dateKey && (item.needsAction || item.type === "alert" || item.type === "today")) {
      days.add(item.dateKey);
    }
  }
  return [...days];
});