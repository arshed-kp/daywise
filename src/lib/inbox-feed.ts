import { endOfDay, isTomorrow, isToday, startOfDay } from "date-fns";
import { db } from "@/lib/db";

export type InboxType = "alert" | "soon" | "today" | "suggestion" | "info" | "done";
export type InboxGroup = "urgent" | "today" | "soon" | "earlier" | "done";

export type InboxAction =
  | { kind: "approve"; id: string }
  | { kind: "dismiss"; id: string }
  | { kind: "restore"; id: string }
  | { kind: "complete-reminder"; id: string }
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
  source: { label: string; href: string };
  main: { label: string; action: InboxAction };
};

const DAY = 24 * 60 * 60 * 1000;

function daysFromNow(date: Date): number {
  return Math.ceil((startOfDay(date).getTime() - startOfDay(new Date()).getTime()) / DAY);
}

function timeLabel(date: Date): string {
  if (isToday(date)) return `Today ${date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
  if (isTomorrow(date)) return `Tomorrow ${date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
  const d = daysFromNow(date);
  if (d < 0) return `${Math.abs(d)} day${Math.abs(d) === 1 ? "" : "s"} late`;
  if (d <= 7) return date.toLocaleDateString([], { weekday: "short", hour: "numeric", minute: "2-digit" });
  return date.toLocaleDateString([], { day: "numeric", month: "short" });
}

export async function buildInboxFeed(userId: string): Promise<InboxFeedItem[]> {
  const now = new Date();
  const soonEnd = endOfDay(new Date(now.getTime() + 3 * DAY));

  const [reminders, tasks, events, documents, notes, inboxItems] = await Promise.all([
    db.reminder.findMany({
      where: { userId, completed: false },
      orderBy: { remindAt: "asc" },
      take: 40
    }),
    db.task.findMany({
      where: { userId, completed: false, dueDate: { not: null } },
      orderBy: { dueDate: "asc" },
      take: 40
    }),
    db.event.findMany({
      where: { userId, start: { gte: now } },
      orderBy: { start: "asc" },
      take: 20
    }),
    db.document.findMany({
      where: { userId, expiryDate: { not: null, lte: soonEnd } },
      orderBy: { expiryDate: "asc" },
      take: 20
    }),
    db.note.findMany({
      where: { userId, noteDate: { not: null } },
      orderBy: { noteDate: "asc" },
      take: 20
    }),
    db.inboxItem.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 60
    })
  ]);

  const items: InboxFeedItem[] = [];

  for (const r of reminders) {
    const d = daysFromNow(r.remindAt);
    const type: InboxType = d < 0 ? "alert" : d === 0 ? "today" : d <= 3 ? "soon" : "info";
    const group: InboxGroup = d < 0 ? "urgent" : d === 0 ? "today" : "soon";
    items.push({
      id: `rem-${r.id}`,
      type,
      title: r.title,
      why: d < 0 ? "This reminder is overdue." : d === 0 ? "This is due today." : "Coming up soon.",
      time: timeLabel(r.remindAt),
      sortAt: new Date(r.remindAt).getTime(),
      group,
      needsAction: type === "alert",
      source: { label: "Open reminders", href: "/reminders" },
      main: { label: "Done", action: { kind: "complete-reminder", id: r.id } }
    });
  }

  for (const t of tasks) {
    if (!t.dueDate) continue;
    const d = daysFromNow(t.dueDate);
    const type: InboxType = d < 0 ? "alert" : d === 0 ? "today" : d <= 3 ? "soon" : "info";
    const group: InboxGroup = d < 0 ? "urgent" : d === 0 ? "today" : "soon";
    items.push({
      id: `task-${t.id}`,
      type,
      title: t.title,
      why: d < 0 ? "This task is overdue." : d === 0 ? "This task is due today." : "This task is coming up.",
      time: timeLabel(t.dueDate),
      sortAt: new Date(t.dueDate).getTime(),
      group,
      needsAction: type === "alert",
      source: { label: "Open tasks", href: "/tasks" },
      main: { label: "Open", action: { kind: "link", href: "/tasks" } }
    });
  }

  for (const e of events) {
    const d = daysFromNow(e.start);
    const type: InboxType = d === 0 ? "today" : d <= 3 ? "soon" : "info";
    const group: InboxGroup = d === 0 ? "today" : "soon";
    items.push({
      id: `event-${e.id}`,
      type,
      title: e.title,
      why: d === 0 ? "This is on your calendar today." : "This is coming up on your calendar.",
      time: timeLabel(e.start),
      sortAt: new Date(e.start).getTime(),
      group,
      needsAction: false,
      source: { label: "Open calendar", href: "/calendar" },
      main: { label: "Open", action: { kind: "link", href: "/calendar" } }
    });
  }

  for (const doc of documents) {
    if (!doc.expiryDate) continue;
    const d = daysFromNow(doc.expiryDate);
    const type: InboxType = d < 0 ? "alert" : d <= 7 ? "soon" : "info";
    const group: InboxGroup = d < 0 ? "urgent" : d <= 3 ? "today" : "soon";
    items.push({
      id: `doc-${doc.id}`,
      type,
      title: `Document expiring: ${doc.title}`,
      why: d < 0 ? "This document has expired." : "This document expires soon.",
      time: timeLabel(doc.expiryDate),
      sortAt: new Date(doc.expiryDate).getTime(),
      group,
      needsAction: type === "alert",
      source: { label: "Open document", href: `/documents/${doc.id}` },
      main: { label: "Open", action: { kind: "link", href: `/documents/${doc.id}` } }
    });
  }

  for (const n of notes) {
    if (!n.noteDate) continue;
    const date = new Date(`${n.noteDate}T00:00:00`);
    if (Number.isNaN(date.getTime())) continue;
    const d = daysFromNow(date);
    items.push({
      id: `note-${n.id}`,
      type: d === 0 ? "today" : "info",
      title: n.title,
      why: d === 0 ? "You planned this note for today." : "A note you saved for a day.",
      time: timeLabel(date),
      sortAt: date.getTime(),
      group: d === 0 ? "today" : "earlier",
      needsAction: false,
      source: { label: "Open notes", href: "/notes" },
      main: { label: "Open", action: { kind: "link", href: "/notes" } }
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

  return items.sort((a, b) => a.sortAt - b.sortAt);
}

export async function countInboxNeedsAction(userId: string): Promise<number> {
  const feed = await buildInboxFeed(userId);
  return feed.filter((i) => i.needsAction).length;
}