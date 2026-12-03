"use server";

import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { revalidatePath } from "next/cache";

export type ExportData = {
  user: {
    id: string;
    name: string;
    email: string;
    currency: string;
    createdAt: Date;
    updatedAt: Date;
  };
  tasks: Array<{
    id: string;
    title: string;
    description: string | null;
    category: string | null;
    priority: string;
    dueDate: Date | null;
    recurrence: string;
    completed: boolean;
    completedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
  events: Array<{
    id: string;
    title: string;
    description: string | null;
    location: string | null;
    start: Date;
    end: Date | null;
    allDay: boolean;
    color: string;
    createdAt: Date;
    updatedAt: Date;
  }>;
  reminders: Array<{
    id: string;
    title: string;
    notes: string | null;
    remindAt: Date;
    repeat: string;
    completed: boolean;
    source: string;
    createdAt: Date;
    updatedAt: Date;
  }>;
  notes: Array<{
    id: string;
    title: string;
    content: string;
    pinned: boolean;
    createdAt: Date;
    updatedAt: Date;
  }>;
  documents: Array<{
    id: string;
    title: string;
    category: string;
    fileName: string;
    storagePath: string;
    mimeType: string;
    size: number;
    textContent: string | null;
    expiryDate: Date | null;
    tags: string | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
  accounts: Array<{
    id: string;
    name: string;
    type: string;
    balance: number;
    currency: string;
    createdAt: Date;
    updatedAt: Date;
  }>;
  expenses: Array<{
    id: string;
    title: string;
    amount: number;
    category: string;
    date: Date;
    notes: string | null;
    accountId: string | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
  incomes: Array<{
    id: string;
    title: string;
    amount: number;
    category: string;
    date: Date;
    notes: string | null;
    accountId: string | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
  budgets: Array<{
    id: string;
    category: string;
    amount: number;
    month: string;
    createdAt: Date;
    updatedAt: Date;
  }>;
  savingsGoals: Array<{
    id: string;
    name: string;
    targetAmount: number;
    currentAmount: number;
    targetDate: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
  investments: Array<{
    id: string;
    name: string;
    type: string;
    investedAmount: number;
    currentValue: number;
    units: number | null;
    purchaseDate: Date | null;
    notes: string | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
  watchlistItems: Array<{
    id: string;
    symbol: string;
    name: string;
    targetPrice: number | null;
    notes: string | null;
    createdAt: Date;
  }>;
  growSkills: Array<{
    id: string;
    title: string;
    category: string;
    description: string | null;
    dailyMinutes: number;
    active: boolean;
    startedAt: Date;
    createdAt: Date;
    updatedAt: Date;
  }>;
  growActivities: Array<{
    id: string;
    skillId: string;
    title: string;
    notes: string | null;
    minutes: number;
    date: Date;
    completed: boolean;
    createdAt: Date;
  }>;
  familySpaces: Array<{
    id: string;
    name: string;
    inviteCode: string;
    ownerId: string;
    createdAt: Date;
    updatedAt: Date;
  }>;
  familyMembers: Array<{
    id: string;
    familySpaceId: string;
    userId: string;
    role: string;
    joinedAt: Date;
  }>;
  familyShares: Array<{
    id: string;
    familySpaceId: string;
    ownerId: string;
    resourceType: string;
    resourceId: string | null;
    title: string;
    content: string | null;
    createdAt: Date;
  }>;
  inboxItems: Array<{
    id: string;
    kind: string;
    title: string;
    detail: string | null;
    payload: string | null;
    status: string;
    createdAt: Date;
    updatedAt: Date;
  }>;
  exportedAt: string;
  version: string;
};

export async function exportDataAction(): Promise<ExportData> {
  const user = await requireApiUser();
  if (!user) throw new Error("Unauthorized");

  const [
    dbUser,
    tasks,
    events,
    reminders,
    notes,
    documents,
    accounts,
    expenses,
    incomes,
    budgets,
    savingsGoals,
    investments,
    watchlistItems,
    growSkills,
    growActivities,
    familySpaces,
    familyMembers,
    familyShares,
    inboxItems
  ] = await Promise.all([
    db.user.findUnique({ where: { id: user.id } }),
    db.task.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    db.event.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    db.reminder.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    db.note.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    db.document.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    db.account.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    db.expense.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    db.income.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    db.budget.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    db.savingsGoal.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    db.investment.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    db.watchlistItem.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    db.growSkill.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    db.growActivity.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    db.familySpace.findMany({ where: { ownerId: user.id }, orderBy: { createdAt: "asc" } }),
    db.familyMember.findMany({ where: { userId: user.id }, orderBy: { joinedAt: "asc" } }),
    db.familyShare.findMany({ where: { ownerId: user.id }, orderBy: { createdAt: "asc" } }),
    db.inboxItem.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } })
  ]);

  if (!dbUser) throw new Error("User not found");

  return {
    user: {
      id: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      currency: dbUser.currency,
      createdAt: dbUser.createdAt,
      updatedAt: dbUser.updatedAt
    },
    tasks,
    events,
    reminders,
    notes,
    documents,
    accounts,
    expenses,
    incomes,
    budgets,
    savingsGoals,
    investments,
    watchlistItems,
    growSkills,
    growActivities,
    familySpaces,
    familyMembers,
    familyShares,
    inboxItems,
    exportedAt: new Date().toISOString(),
    version: "1.0.0"
  };
}

export async function importDataAction(formData: FormData): Promise<{ ok: boolean; message: string }> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Unauthorized" };

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { ok: false, message: "No file provided." };
  }

  let jsonData: ExportData;
  try {
    const text = await file.text();
    jsonData = JSON.parse(text);
  } catch {
    return { ok: false, message: "Invalid JSON file." };
  }

  if (!jsonData.version || jsonData.version !== "1.0.0") {
    return { ok: false, message: "Unsupported export version." };
  }

  try {
    await db.$transaction(async (tx) => {
      await tx.task.deleteMany({ where: { userId: user.id } });
      await tx.event.deleteMany({ where: { userId: user.id } });
      await tx.reminder.deleteMany({ where: { userId: user.id } });
      await tx.note.deleteMany({ where: { userId: user.id } });
      await tx.document.deleteMany({ where: { userId: user.id } });
      await tx.account.deleteMany({ where: { userId: user.id } });
      await tx.expense.deleteMany({ where: { userId: user.id } });
      await tx.income.deleteMany({ where: { userId: user.id } });
      await tx.budget.deleteMany({ where: { userId: user.id } });
      await tx.savingsGoal.deleteMany({ where: { userId: user.id } });
      await tx.investment.deleteMany({ where: { userId: user.id } });
      await tx.watchlistItem.deleteMany({ where: { userId: user.id } });
      await tx.growActivity.deleteMany({ where: { userId: user.id } });
      await tx.growSkill.deleteMany({ where: { userId: user.id } });
      await tx.familyShare.deleteMany({ where: { ownerId: user.id } });
      await tx.familyMember.deleteMany({ where: { userId: user.id } });
      await tx.familySpace.deleteMany({ where: { ownerId: user.id } });
      await tx.inboxItem.deleteMany({ where: { userId: user.id } });

      if (jsonData.tasks.length > 0) {
        await tx.task.createMany({
          data: jsonData.tasks.map((t) => ({
            ...t,
            userId: user.id,
            dueDate: t.dueDate ? new Date(t.dueDate) : null,
            completedAt: t.completedAt ? new Date(t.completedAt) : null,
            createdAt: new Date(t.createdAt),
            updatedAt: new Date(t.updatedAt)
          }))
        });
      }

      if (jsonData.events.length > 0) {
        await tx.event.createMany({
          data: jsonData.events.map((e) => ({
            ...e,
            userId: user.id,
            start: new Date(e.start),
            end: e.end ? new Date(e.end) : null,
            createdAt: new Date(e.createdAt),
            updatedAt: new Date(e.updatedAt)
          }))
        });
      }

      if (jsonData.reminders.length > 0) {
        await tx.reminder.createMany({
          data: jsonData.reminders.map((r) => ({
            ...r,
            userId: user.id,
            remindAt: new Date(r.remindAt),
            createdAt: new Date(r.createdAt),
            updatedAt: new Date(r.updatedAt)
          }))
        });
      }

      if (jsonData.notes.length > 0) {
        await tx.note.createMany({
          data: jsonData.notes.map((n) => ({
            ...n,
            userId: user.id,
            createdAt: new Date(n.createdAt),
            updatedAt: new Date(n.updatedAt)
          }))
        });
      }

      if (jsonData.documents.length > 0) {
        await tx.document.createMany({
          data: jsonData.documents.map((d) => ({
            ...d,
            userId: user.id,
            expiryDate: d.expiryDate ? new Date(d.expiryDate) : null,
            createdAt: new Date(d.createdAt),
            updatedAt: new Date(d.updatedAt)
          }))
        });
      }

      if (jsonData.accounts.length > 0) {
        await tx.account.createMany({
          data: jsonData.accounts.map((a) => ({
            ...a,
            userId: user.id,
            createdAt: new Date(a.createdAt),
            updatedAt: new Date(a.updatedAt)
          }))
        });
      }

      if (jsonData.expenses.length > 0) {
        await tx.expense.createMany({
          data: jsonData.expenses.map((e) => ({
            ...e,
            userId: user.id,
            date: new Date(e.date),
            createdAt: new Date(e.createdAt),
            updatedAt: new Date(e.updatedAt)
          }))
        });
      }

      if (jsonData.incomes.length > 0) {
        await tx.income.createMany({
          data: jsonData.incomes.map((i) => ({
            ...i,
            userId: user.id,
            date: new Date(i.date),
            createdAt: new Date(i.createdAt),
            updatedAt: new Date(i.updatedAt)
          }))
        });
      }

      if (jsonData.budgets.length > 0) {
        await tx.budget.createMany({
          data: jsonData.budgets.map((b) => ({
            ...b,
            userId: user.id,
            createdAt: new Date(b.createdAt),
            updatedAt: new Date(b.updatedAt)
          }))
        });
      }

      if (jsonData.savingsGoals.length > 0) {
        await tx.savingsGoal.createMany({
          data: jsonData.savingsGoals.map((g) => ({
            ...g,
            userId: user.id,
            targetDate: g.targetDate ? new Date(g.targetDate) : null,
            createdAt: new Date(g.createdAt),
            updatedAt: new Date(g.updatedAt)
          }))
        });
      }

      if (jsonData.investments.length > 0) {
        await tx.investment.createMany({
          data: jsonData.investments.map((i) => ({
            ...i,
            userId: user.id,
            purchaseDate: i.purchaseDate ? new Date(i.purchaseDate) : null,
            createdAt: new Date(i.createdAt),
            updatedAt: new Date(i.updatedAt)
          }))
        });
      }

      if (jsonData.watchlistItems.length > 0) {
        await tx.watchlistItem.createMany({
          data: jsonData.watchlistItems.map((w) => ({
            ...w,
            userId: user.id,
            createdAt: new Date(w.createdAt)
          }))
        });
      }

      if (jsonData.growSkills.length > 0) {
        await tx.growSkill.createMany({
          data: jsonData.growSkills.map((s) => ({
            ...s,
            userId: user.id,
            startedAt: new Date(s.startedAt),
            createdAt: new Date(s.createdAt),
            updatedAt: new Date(s.updatedAt)
          }))
        });
      }

      if (jsonData.growActivities.length > 0) {
        await tx.growActivity.createMany({
          data: jsonData.growActivities.map((a) => ({
            ...a,
            userId: user.id,
            date: new Date(a.date),
            createdAt: new Date(a.createdAt)
          }))
        });
      }

      if (jsonData.familySpaces.length > 0) {
        await tx.familySpace.createMany({
          data: jsonData.familySpaces.map((s) => ({
            ...s,
            ownerId: user.id,
            createdAt: new Date(s.createdAt),
            updatedAt: new Date(s.updatedAt)
          }))
        });
      }

      if (jsonData.familyMembers.length > 0) {
        await tx.familyMember.createMany({
          data: jsonData.familyMembers.map((m) => ({
            ...m,
            userId: user.id,
            joinedAt: new Date(m.joinedAt)
          }))
        });
      }

      if (jsonData.familyShares.length > 0) {
        await tx.familyShare.createMany({
          data: jsonData.familyShares.map((s) => ({
            ...s,
            ownerId: user.id,
            createdAt: new Date(s.createdAt)
          }))
        });
      }

      if (jsonData.inboxItems.length > 0) {
        await tx.inboxItem.createMany({
          data: jsonData.inboxItems.map((i) => ({
            ...i,
            userId: user.id,
            createdAt: new Date(i.createdAt),
            updatedAt: new Date(i.updatedAt)
          }))
        });
      }
    });

    revalidatePath("/dashboard");
    revalidatePath("/tasks");
    revalidatePath("/calendar");
    revalidatePath("/reminders");
    revalidatePath("/notes");
    revalidatePath("/documents");
    revalidatePath("/money");
    revalidatePath("/investments");
    revalidatePath("/grow");
    revalidatePath("/family");
    revalidatePath("/inbox");
    revalidatePath("/settings");

    return { ok: true, message: "Data imported successfully. The page will reload." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Import failed."
    };
  }
}