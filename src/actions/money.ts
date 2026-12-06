"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import {
  accountSchema,
  budgetSchema,
  expenseSchema,
  incomeSchema,
  savingsGoalSchema
} from "@/lib/validators";
import type { ActionResult } from "@/lib/types";

async function getOwnedAccount(userId: string, accountId?: string) {
  if (!accountId) return null;
  return db.account.findFirst({ where: { id: accountId, userId } });
}

function revalidateMoney() {
  revalidatePath("/money");
  revalidatePath("/dashboard");
}

export async function createExpenseAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const parsed = expenseSchema.safeParse({
    title: formData.get("title"),
    amount: formData.get("amount"),
    category: formData.get("category") || "Other",
    date: formData.get("date"),
    notes: formData.get("notes"),
    accountId:
      formData.get("accountId") === "none" ? undefined : formData.get("accountId")
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the expense fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  const account = await getOwnedAccount(user.id, parsed.data.accountId);
  if (parsed.data.accountId && !account) {
    return { ok: false, message: "Choose one of your own accounts." };
  }

  await db.expense.create({ data: { userId: user.id, ...parsed.data } });
  if (account) {
    await db.account.update({
      where: { id: account.id },
      data: { balance: { decrement: parsed.data.amount } }
    });
  }

  revalidateMoney();
  return { ok: true, message: "Expense recorded." };
}

export async function createIncomeAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const parsed = incomeSchema.safeParse({
    title: formData.get("title"),
    amount: formData.get("amount"),
    category: formData.get("category") || "Salary",
    date: formData.get("date"),
    notes: formData.get("notes"),
    accountId:
      formData.get("accountId") === "none" ? undefined : formData.get("accountId")
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the income fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  const account = await getOwnedAccount(user.id, parsed.data.accountId);
  if (parsed.data.accountId && !account) {
    return { ok: false, message: "Choose one of your own accounts." };
  }

  await db.income.create({ data: { userId: user.id, ...parsed.data } });
  if (account) {
    await db.account.update({
      where: { id: account.id },
      data: { balance: { increment: parsed.data.amount } }
    });
  }

  revalidateMoney();
  return { ok: true, message: "Income recorded." };
}

export async function updateExpenseAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const id = String(formData.get("id") || "");
  if (!id) return { ok: false, message: "Missing expense id." };

  const parsed = expenseSchema.safeParse({
    title: formData.get("title"),
    amount: formData.get("amount"),
    category: formData.get("category") || "Other",
    date: formData.get("date"),
    notes: formData.get("notes"),
    accountId:
      formData.get("accountId") === "none" ? undefined : formData.get("accountId")
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the expense fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  const existing = await db.expense.findFirst({ where: { id, userId: user.id } });
  if (!existing) return { ok: false, message: "Expense not found." };

  const newAccount = await getOwnedAccount(user.id, parsed.data.accountId);
  if (parsed.data.accountId && !newAccount) {
    return { ok: false, message: "Choose one of your own accounts." };
  }

  // Revert old account balance
  if (existing.accountId) {
    await db.account.updateMany({
      where: { id: existing.accountId, userId: user.id },
      data: { balance: { increment: existing.amount } }
    });
  }

  // Apply new account balance
  if (newAccount) {
    await db.account.update({
      where: { id: newAccount.id },
      data: { balance: { decrement: parsed.data.amount } }
    });
  }

  await db.expense.update({
    where: { id: existing.id },
    data: { userId: user.id, ...parsed.data }
  });

  revalidateMoney();
  return { ok: true, message: "Expense updated." };
}

export async function updateIncomeAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const id = String(formData.get("id") || "");
  if (!id) return { ok: false, message: "Missing income id." };

  const parsed = incomeSchema.safeParse({
    title: formData.get("title"),
    amount: formData.get("amount"),
    category: formData.get("category") || "Salary",
    date: formData.get("date"),
    notes: formData.get("notes"),
    accountId:
      formData.get("accountId") === "none" ? undefined : formData.get("accountId")
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the income fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  const existing = await db.income.findFirst({ where: { id, userId: user.id } });
  if (!existing) return { ok: false, message: "Income not found." };

  const newAccount = await getOwnedAccount(user.id, parsed.data.accountId);
  if (parsed.data.accountId && !newAccount) {
    return { ok: false, message: "Choose one of your own accounts." };
  }

  // Revert old account balance
  if (existing.accountId) {
    await db.account.updateMany({
      where: { id: existing.accountId, userId: user.id },
      data: { balance: { decrement: existing.amount } }
    });
  }

  // Apply new account balance
  if (newAccount) {
    await db.account.update({
      where: { id: newAccount.id },
      data: { balance: { increment: parsed.data.amount } }
    });
  }

  await db.income.update({
    where: { id: existing.id },
    data: { userId: user.id, ...parsed.data }
  });

  revalidateMoney();
  return { ok: true, message: "Income updated." };
}

export async function deleteExpenseAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  const expense = await db.expense.findFirst({ where: { id, userId: user.id } });
  if (!expense) return;

  await db.expense.delete({ where: { id: expense.id } });
  if (expense.accountId) {
    await db.account.updateMany({
      where: { id: expense.accountId, userId: user.id },
      data: { balance: { increment: expense.amount } }
    });
  }
  revalidateMoney();
}

export async function deleteIncomeAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  const income = await db.income.findFirst({ where: { id, userId: user.id } });
  if (!income) return;

  await db.income.delete({ where: { id: income.id } });
  if (income.accountId) {
    await db.account.updateMany({
      where: { id: income.accountId, userId: user.id },
      data: { balance: { decrement: income.amount } }
    });
  }
  revalidateMoney();
}

export async function saveBudgetAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const parsed = budgetSchema.safeParse({
    category: formData.get("category"),
    amount: formData.get("amount"),
    month: formData.get("month")
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the budget fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  await db.budget.upsert({
    where: {
      userId_category_month: {
        userId: user.id,
        category: parsed.data.category,
        month: parsed.data.month
      }
    },
    create: { userId: user.id, ...parsed.data },
    update: { amount: parsed.data.amount }
  });

  revalidateMoney();
  return { ok: true, message: "Budget saved." };
}

export async function deleteBudgetAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  await db.budget.deleteMany({ where: { id, userId: user.id } });
  revalidateMoney();
}

export async function createSavingsGoalAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const parsed = savingsGoalSchema.safeParse({
    name: formData.get("name"),
    targetAmount: formData.get("targetAmount"),
    currentAmount: formData.get("currentAmount") || 0,
    targetDate: formData.get("targetDate")
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the goal fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  await db.savingsGoal.create({ data: { userId: user.id, ...parsed.data } });
  revalidateMoney();
  return { ok: true, message: "Savings goal created." };
}

export async function contributeToGoalAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };
  const id = String(formData.get("id") || "");
  const amount = Number(formData.get("amount"));

  if (!id || !Number.isFinite(amount) || amount <= 0) {
    return { ok: false, message: "Enter an amount greater than zero." };
  }

  const result = await db.savingsGoal.updateMany({
    where: { id, userId: user.id },
    data: { currentAmount: { increment: amount } }
  });
  if (result.count === 0) return { ok: false, message: "Goal not found." };

  revalidateMoney();
  return { ok: true, message: "Savings added to the goal." };
}

export async function deleteSavingsGoalAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  await db.savingsGoal.deleteMany({ where: { id, userId: user.id } });
  revalidateMoney();
}

export async function createAccountAction(formData: FormData): Promise<ActionResult> {
  const user = await requireApiUser();
  if (!user) return { ok: false, message: "Please sign in again." };

  const parsed = accountSchema.safeParse({
    name: formData.get("name"),
    type: formData.get("type") || "bank",
    balance: formData.get("balance") || 0,
    currency: formData.get("currency") || user.currency
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Check the account fields.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  await db.account.create({
    data: {
      userId: user.id,
      name: parsed.data.name,
      type: parsed.data.type,
      balance: parsed.data.balance,
      currency: parsed.data.currency.toUpperCase()
    }
  });
  revalidateMoney();
  return { ok: true, message: "Account added." };
}

export async function deleteAccountAction(formData: FormData) {
  const user = await requireApiUser();
  if (!user) return;
  const id = String(formData.get("id") || "");
  if (!id) return;

  await db.account.deleteMany({ where: { id, userId: user.id } });
  revalidateMoney();
}

export async function getRecentMoneyAction() {
  const user = await requireApiUser();
  if (!user) return [];
  const [expenses, incomes] = await Promise.all([
    db.expense.findMany({
      where: { userId: user.id },
      orderBy: { date: "desc" },
      take: 12,
      select: { id: true, title: true, amount: true, category: true, date: true, accountId: true }
    }),
    db.income.findMany({
      where: { userId: user.id },
      orderBy: { date: "desc" },
      take: 12,
      select: { id: true, title: true, amount: true, category: true, date: true, accountId: true }
    })
  ]);
  return [
    ...expenses.map((e) => ({ id: e.id, kind: "expense", title: e.title, amount: e.amount, category: e.category, date: e.date.toISOString(), accountId: e.accountId })),
    ...incomes.map((i) => ({ id: i.id, kind: "income", title: i.title, amount: i.amount, category: i.category, date: i.date.toISOString(), accountId: i.accountId }))
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 12);
}
