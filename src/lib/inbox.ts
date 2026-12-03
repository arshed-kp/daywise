import { addDays, endOfDay, format, startOfDay, subDays } from "date-fns";
import { db } from "@/lib/db";

export async function syncInboxSuggestions(userId: string) {
  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);
  const expiryWindowEnd = endOfDay(addDays(now, 30));
  const expiryWindowStart = startOfDay(subDays(now, 30));

  const [expiringDocuments, dueTasks] = await Promise.all([
    db.document.findMany({
      where: {
        userId,
        expiryDate: {
          gte: expiryWindowStart,
          lte: expiryWindowEnd
        }
      },
      orderBy: { expiryDate: "asc" },
      take: 10
    }),
    db.task.findMany({
      where: {
        userId,
        completed: false,
        dueDate: { gte: todayStart, lte: todayEnd }
      },
      orderBy: { dueDate: "asc" },
      take: 10
    })
  ]);

  const suggestions: {
    kind: string;
    title: string;
    detail: string;
    payload: string;
  }[] = [];

  for (const document of expiringDocuments) {
    if (!document.expiryDate) continue;
    suggestions.push({
      kind: "document-expiry",
      title: `Document expiring: ${document.title}`,
      detail: `${document.category} · expires ${format(document.expiryDate, "d MMM yyyy")}. Approve to create a reminder one week before.`,
      payload: JSON.stringify({
        documentId: document.id,
        expiryDate: document.expiryDate.toISOString()
      })
    });
  }

  for (const task of dueTasks) {
    if (!task.dueDate) continue;
    suggestions.push({
      kind: "task-followup",
      title: `Task due today: ${task.title}`,
      detail: "Approve to add a reminder so this task does not slip away.",
      payload: JSON.stringify({
        taskId: task.id,
        dueDate: task.dueDate.toISOString()
      })
    });
  }

  for (const suggestion of suggestions) {
    const existing = await db.inboxItem.findFirst({
      where: {
        userId,
        kind: suggestion.kind,
        payload: suggestion.payload
      },
      select: { id: true }
    });
    if (!existing) {
      await db.inboxItem.create({
        data: {
          userId,
          ...suggestion
        }
      });
    }
  }
}
