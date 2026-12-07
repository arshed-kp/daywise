import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, lazy } from "react";
import {
  addMonths,
  endOfMonth,
  format,
  startOfMonth,
  subMonths
} from "date-fns";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  ChevronLeft,
  ChevronRight,
  Landmark,
  PiggyBank,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet
} from "lucide-react";
import {
  contributeToGoalAction,
  createAccountAction,
  createExpenseAction,
  createIncomeAction,
  createSavingsGoalAction,
  deleteAccountAction,
  deleteBudgetAction,
  deleteExpenseAction,
  deleteIncomeAction,
  deleteSavingsGoalAction,
  saveBudgetAction,
  updateExpenseAction,
  updateIncomeAction
} from "@/actions/money";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { EmptyState } from "@/components/ui/empty-state";
import { FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MoneyFlow } from "@/components/money/MoneyFlow";
import { QuickAddMoney } from "@/components/money/QuickAddMoney";
import { MoneyHelpers } from "@/components/money/MoneyHelpers";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

const CategoryPie = lazy(() =>
  import("@/components/charts/category-pie").then((mod) => ({
    default: mod.CategoryPie
  }))
);

const FinanceChart = lazy(() =>
  import("@/components/charts/finance-chart").then((mod) => ({
    default: mod.FinanceChart
  }))
);

function CategoryPieWrapper({
  data,
  currency
}: {
  data: { name: string; value: number }[];
  currency: string;
}) {
  return (
    <Suspense fallback={<div className="h-[220px] w-full animate-pulse bg-muted/30 rounded-xl" />}>
      <CategoryPie data={data} currency={currency} />
    </Suspense>
  );
}

function FinanceChartWrapper({
  data,
  currency
}: {
  data: { month: string; income: number; expense: number }[];
  currency: string;
}) {
  return (
    <Suspense fallback={<div className="h-[270px] w-full animate-pulse bg-muted/30 rounded-xl" />}>
      <FinanceChart data={data} currency={currency} />
    </Suspense>
  );
}

import {
  formatDate,
  lastNMonthKeys,
  monthKey,
  monthLabel,
  toDateInputValue
} from "@/lib/dates";
import { formatCurrency, percent } from "@/lib/utils";
import type { FinanceChartPoint } from "@/lib/types";

export const metadata: Metadata = {
  title: "Money"
};

type TransactionRow = {
  id: string;
  kind: "expense" | "income";
  title: string;
  amount: number;
  category: string;
  date: Date;
  accountName?: string | null;
  accountId?: string | null;
};

export default async function MoneyPage({
  searchParams
}: {
  searchParams: Promise<{ month?: string; view?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const currentMonth = startOfMonth(new Date());

  let selectedMonth = currentMonth;
  if (params.month && /^\d{4}-\d{2}$/.test(params.month)) {
    const [year, month] = params.month.split("-").map(Number);
    const candidate = new Date(year, month - 1, 1);
    if (!Number.isNaN(candidate.getTime())) {
      selectedMonth = startOfMonth(candidate);
    }
  }

  const selectedKey = monthKey(selectedMonth);
  const monthStart = startOfMonth(selectedMonth);
  const monthEnd = endOfMonth(selectedMonth);
  const sixMonthStart = startOfMonth(subMonths(selectedMonth, 5));

  const [
    expenses,
    incomes,
    accounts,
    budgets,
    goals,
    trendExpenses,
    trendIncomes,
    categoryGroups,
    bills
  ] = await Promise.all([
    db.expense.findMany({
      where: { userId: user.id, date: { gte: monthStart, lte: monthEnd } },
      include: { account: { select: { name: true } } },
      orderBy: { date: "desc" }
    }),
    db.income.findMany({
      where: { userId: user.id, date: { gte: monthStart, lte: monthEnd } },
      include: { account: { select: { name: true } } },
      orderBy: { date: "desc" }
    }),
    db.account.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "asc" }
    }),
    db.budget.findMany({
      where: { userId: user.id, month: selectedKey },
      orderBy: { category: "asc" }
    }),
    db.savingsGoal.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" }
    }),
    db.expense.findMany({
      where: { userId: user.id, date: { gte: sixMonthStart, lte: monthEnd } },
      select: { amount: true, date: true }
    }),
    db.income.findMany({
      where: { userId: user.id, date: { gte: sixMonthStart, lte: monthEnd } },
      select: { amount: true, date: true }
    }),
    db.expense.groupBy({
      by: ["category"],
      where: { userId: user.id, date: { gte: monthStart, lte: monthEnd } },
      _sum: { amount: true }
    }),
    db.reminder.findMany({
      where: { userId: user.id, type: "bill", completed: false },
      orderBy: { remindAt: "asc" }
    })
  ]);

  const totalIncome = incomes.reduce((sum, item) => sum + item.amount, 0);
  const totalExpense = expenses.reduce((sum, item) => sum + item.amount, 0);
  const net = totalIncome - totalExpense;
  const totalBalance = accounts.reduce((sum, account) => sum + account.balance, 0);

  const chartData: FinanceChartPoint[] = lastNMonthKeys(6, selectedMonth).map((key) => {
    const income = trendIncomes
      .filter((item) => format(item.date, "yyyy-MM") === key)
      .reduce((sum, item) => sum + item.amount, 0);
    const expense = trendExpenses
      .filter((item) => format(item.date, "yyyy-MM") === key)
      .reduce((sum, item) => sum + item.amount, 0);
    return {
      month: format(new Date(`${key}-01T00:00:00`), "MMM"),
      income,
      expense
    };
  });

  const categoryData = categoryGroups
    .map((item) => ({ name: item.category, value: item._sum.amount ?? 0 }))
    .sort((a, b) => b.value - a.value);

  const spentByCategory = new Map(
    categoryGroups.map((item) => [item.category, item._sum.amount ?? 0])
  );

  const transactions: TransactionRow[] = [
    ...expenses.map((expense) => ({
      id: expense.id,
      kind: "expense" as const,
      title: expense.title,
      amount: expense.amount,
      category: expense.category,
      date: expense.date,
      accountName: expense.account?.name,
      accountId: expense.accountId
    })),
    ...incomes.map((income) => ({
      id: income.id,
      kind: "income" as const,
      title: income.title,
      amount: income.amount,
      category: income.category,
      date: income.date,
      accountName: income.account?.name,
      accountId: income.accountId
    }))
  ].sort((a, b) => b.date.getTime() - a.date.getTime());

  const prevMonth = format(addMonths(selectedMonth, -1), "yyyy-MM");
  const nextMonth = format(addMonths(selectedMonth, 1), "yyyy-MM");
  const todayDate = toDateInputValue(new Date());
  const lastMonthKey = format(addMonths(selectedMonth, -1), "yyyy-MM");
  const lastMonthExpense = trendExpenses
    .filter((item) => format(item.date, "yyyy-MM") === lastMonthKey)
    .reduce((sum, item) => sum + item.amount, 0);
  const newMoney = process.env.NEW_MONEY === "true";
  const showNew = newMoney && params.view !== "classic";

  return (
    <div className="page-shell">
      {showNew ? (
        <div className="mb-5 space-y-3">
          <div className="flex justify-end">
            <Link
              href="/money?view=classic"
              className="text-xs font-medium text-muted-foreground underline-offset-2 hover:underline"
            >
              Classic view
            </Link>
          </div>
          <MoneyFlow
            totalIncome={totalIncome}
            totalExpense={totalExpense}
            lastMonthExpense={lastMonthExpense}
            categoryGroups={categoryGroups.map((c) => ({ category: c.category, sum: c._sum.amount ?? 0 }))}
            currency={user.currency}
          />
          <QuickAddMoney
            accounts={accounts.map((a) => ({ id: a.id, name: a.name }))}
            currency={user.currency}
            recent={transactions.slice(0, 12).map((t) => ({
              id: t.id,
              kind: t.kind,
              title: t.title,
              amount: t.amount,
              category: t.category,
              date: t.date.toISOString(),
              accountId: t.accountId
            }))}
          />
          <MoneyHelpers
            budgets={budgets.map((b) => ({ category: b.category, limit: b.amount }))}
            spentByCategory={Object.fromEntries(spentByCategory)}
            goals={goals.map((g) => ({
              id: g.id,
              name: g.name,
              targetAmount: g.targetAmount,
              savedAmount: g.currentAmount,
              targetDate: g.targetDate
            }))}
            bills={bills.map((b) => ({ id: b.id, title: b.title, remindAt: b.remindAt }))}
            totalIncome={totalIncome}
            totalExpense={totalExpense}
            categoryGroups={categoryGroups.map((c) => ({ category: c.category, sum: c._sum.amount ?? 0 }))}
            currency={user.currency}
            monthKey={selectedKey}
          />
        </div>
      ) : null}
      <PageHeader
        title="Money"
        description="A clear record of what comes in, what goes out and what you are building."
      >
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="icon" asChild aria-label="Previous month">
            <Link href={`/money?month=${prevMonth}`}>
              <ChevronLeft className="h-4 w-4" />
            </Link>
          </Button>
          <Badge variant="secondary" className="h-9 px-3 text-xs font-medium">
            {monthLabel(selectedKey)}
          </Badge>
          <Button variant="outline" size="icon" asChild aria-label="Next month">
            <Link href={`/money?month=${nextMonth}`}>
              <ChevronRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/money">This month</Link>
          </Button>
        </div>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Income"
          value={formatCurrency(totalIncome, user.currency)}
          hint={monthLabel(selectedKey)}
          icon={TrendingUp}
          tone="green"
        />
        <StatCard
          label="Expenses"
          value={formatCurrency(totalExpense, user.currency)}
          hint={monthLabel(selectedKey)}
          icon={TrendingDown}
          tone="rose"
        />
        <StatCard
          label="Cashflow"
          value={formatCurrency(net, user.currency)}
          hint={net >= 0 ? "You kept more than you spent" : "Spending is ahead of income"}
          icon={Wallet}
          tone={net >= 0 ? "green" : "rose"}
        />
        <StatCard
          label="Account balance"
          value={formatCurrency(totalBalance, user.currency)}
          hint={`${accounts.length} account${accounts.length === 1 ? "" : "s"} tracked`}
          icon={Landmark}
          tone="navy"
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Income and expenses</CardTitle>
            <p className="text-xs text-muted-foreground">
              Six months ending {monthLabel(selectedKey)}.
            </p>
          </CardHeader>
          <CardContent>
            <FinanceChartWrapper data={chartData} currency={user.currency} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Spending by category</CardTitle>
            <p className="text-xs text-muted-foreground">{monthLabel(selectedKey)}</p>
          </CardHeader>
          <CardContent>
            {categoryData.length === 0 ? (
              <EmptyState
                icon={PiggyBank}
                title="No expenses this month"
                description="Add an expense to see where your money is going."
              />
            ) : (
              <>
                <CategoryPieWrapper data={categoryData} currency={user.currency} />
                <div className="mt-1 space-y-1.5">
                  {categoryData.slice(0, 4).map((item, index) => (
                    <div key={item.name} className="flex items-center gap-2 text-xs">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{
                          backgroundColor: ["#32669d", "#60a5fa", "#93c5fd", "#7dd3fc"][index]
                        }}
                      />
                      <span className="flex-1 truncate text-muted-foreground">{item.name}</span>
                      <span className="font-medium text-navy-950">
                        {formatCurrency(item.value, user.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[400px_1fr]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Add a transaction</CardTitle>
            <p className="text-xs text-muted-foreground">
              Link it to an account to keep the balance in sync.
            </p>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="expense">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="expense">Expense</TabsTrigger>
                <TabsTrigger value="income">Income</TabsTrigger>
              </TabsList>

              <TabsContent value="expense">
                <ActionForm action={createExpenseAction} submitLabel="Add expense" footerClassName="justify-start">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="expense-title">Expense</Label>
                      <Input id="expense-title" name="title" placeholder="Groceries" required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="expense-amount">Amount</Label>
                      <Input id="expense-amount" name="amount" type="number" min="0.01" step="0.01" required />
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="expense-category">Category</Label>
                      <Input id="expense-category" name="category" defaultValue="Other" required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="expense-date">Date</Label>
                      <Input id="expense-date" name="date" type="date" defaultValue={todayDate} required />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Account</Label>
                    <Select name="accountId" defaultValue="none">
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No account</SelectItem>
                        {accounts.map((account) => (
                          <SelectItem key={account.id} value={account.id}>
                            {account.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="expense-notes">Notes</Label>
                    <Input id="expense-notes" name="notes" placeholder="Optional" />
                  </div>
                </ActionForm>
              </TabsContent>

              <TabsContent value="income">
                <ActionForm action={createIncomeAction} submitLabel="Add income" footerClassName="justify-start">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="income-title">Income</Label>
                      <Input id="income-title" name="title" placeholder="Salary" required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="income-amount">Amount</Label>
                      <Input id="income-amount" name="amount" type="number" min="0.01" step="0.01" required />
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="income-category">Category</Label>
                      <Input id="income-category" name="category" defaultValue="Salary" required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="income-date">Date</Label>
                      <Input id="income-date" name="date" type="date" defaultValue={todayDate} required />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Account</Label>
                    <Select name="accountId" defaultValue="none">
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No account</SelectItem>
                        {accounts.map((account) => (
                          <SelectItem key={account.id} value={account.id}>
                            {account.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="income-notes">Notes</Label>
                    <Input id="income-notes" name="notes" placeholder="Optional" />
                  </div>
                </ActionForm>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent transactions</CardTitle>
            <p className="text-xs text-muted-foreground">
              {transactions.length} transaction{transactions.length === 1 ? "" : "s"} in{" "}
              {monthLabel(selectedKey)}.
            </p>
          </CardHeader>
          <CardContent>
            {transactions.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title="No transactions this month"
                description="Use the form to add an expense or income entry."
              />
            ) : (
              <div className="divide-y">
                {transactions.slice(0, 15).map((transaction) => (
                  <div key={`${transaction.kind}-${transaction.id}`} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <div
                      className={
                        transaction.kind === "income"
                          ? "rounded-xl bg-emerald-50 p-2 text-emerald-700"
                          : "rounded-xl bg-rose-50 p-2 text-rose-700"
                      }
                    >
                      {transaction.kind === "income" ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-navy-950">
                        {transaction.title}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatDate(transaction.date, "d MMM")} · {transaction.category}
                        {transaction.accountName ? ` · ${transaction.accountName}` : ""}
                      </p>
                    </div>
                    <p
                      className={
                        transaction.kind === "income"
                          ? "text-sm font-semibold text-emerald-600"
                          : "text-sm font-semibold text-rose-600"
                      }
                    >
                      {transaction.kind === "income" ? "+" : "-"}
                      {formatCurrency(transaction.amount, user.currency)}
                    </p>
                    <div className="flex items-center gap-1">
                      <FormDialog
                        triggerLabel="Edit"
                        triggerVariant="ghost"
                        triggerSize="sm"
                        title={`Edit ${transaction.kind}`}
                        action={
                          transaction.kind === "income"
                            ? updateIncomeAction
                            : updateExpenseAction
                        }
                        submitLabel="Save"
                      >
                        <input type="hidden" name="id" value={transaction.id} />
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="space-y-2">
                            <Label htmlFor={`edit-${transaction.id}-title`}>
                              {transaction.kind === "income" ? "Income" : "Expense"}
                            </Label>
                            <Input
                              id={`edit-${transaction.id}-title`}
                              name="title"
                              defaultValue={transaction.title}
                              required
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor={`edit-${transaction.id}-amount`}>Amount</Label>
                            <Input
                              id={`edit-${transaction.id}-amount`}
                              name="amount"
                              type="number"
                              min="0.01"
                              step="0.01"
                              defaultValue={transaction.amount}
                              required
                            />
                          </div>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="space-y-2">
                            <Label htmlFor={`edit-${transaction.id}-category`}>Category</Label>
                            <Input
                              id={`edit-${transaction.id}-category`}
                              name="category"
                              defaultValue={transaction.category}
                              required
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor={`edit-${transaction.id}-date`}>Date</Label>
                            <Input
                              id={`edit-${transaction.id}-date`}
                              name="date"
                              type="date"
                              defaultValue={toDateInputValue(transaction.date)}
                              required
                            />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label>Account</Label>
                          <Select name="accountId" defaultValue="none">
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">No account</SelectItem>
                              {accounts.map((account) => (
                                <SelectItem key={account.id} value={account.id}>
                                  {account.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </FormDialog>
                      <ConfirmDelete
                        action={
                          transaction.kind === "income"
                            ? deleteIncomeAction
                            : deleteExpenseAction
                        }
                        id={transaction.id}
                        title="Delete this transaction?"
                        description="The amount will be removed from your records and account balance."
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex-row items-start justify-between space-y-0">
            <div>
              <CardTitle>Budgets</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">{monthLabel(selectedKey)}</p>
            </div>
            <FormDialog
              triggerLabel="Add"
              triggerIcon="plus"
              title="Set a budget"
              description={`Add or update a category budget for ${monthLabel(selectedKey)}.`}
              action={saveBudgetAction}
              submitLabel="Save budget"
            >
              <input type="hidden" name="month" value={selectedKey} />
              <div className="space-y-2">
                <Label htmlFor="budget-category">Category</Label>
                <Input id="budget-category" name="category" placeholder="Food" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="budget-amount">Monthly amount</Label>
                <Input id="budget-amount" name="amount" type="number" min="0.01" step="0.01" required />
              </div>
            </FormDialog>
          </CardHeader>
          <CardContent>
            {budgets.length === 0 ? (
              <EmptyState
                icon={Target}
                title="No budgets set"
                description="Set a category budget to make monthly spending easier to see."
              />
            ) : (
              <div className="space-y-4">
                {budgets.map((budget) => {
                  const spent = spentByCategory.get(budget.category) ?? 0;
                  const usage = percent(spent, budget.amount);
                  const over = spent > budget.amount;
                  return (
                    <div key={budget.id}>
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                        <span className="truncate font-medium text-navy-950">
                          {budget.category}
                        </span>
                        <div className="flex items-center gap-1">
                          <span className={over ? "text-xs font-medium text-rose-600" : "text-xs text-muted-foreground"}>
                            {formatCurrency(spent, user.currency)} / {formatCurrency(budget.amount, user.currency)}
                          </span>
                          <ConfirmDelete
                            action={deleteBudgetAction}
                            id={budget.id}
                            title="Delete this budget?"
                            description="The category budget will be removed."
                          />
                        </div>
                      </div>
                      <Progress
                        value={usage}
                        className={over ? "[&>div]:bg-rose-500" : undefined}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between space-y-0">
            <div>
              <CardTitle>Savings goals</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">Build toward something specific.</p>
            </div>
            <FormDialog
              triggerLabel="New"
              triggerIcon="plus"
              title="Create a savings goal"
              action={createSavingsGoalAction}
              submitLabel="Create goal"
            >
              <div className="space-y-2">
                <Label htmlFor="goal-name">Goal name</Label>
                <Input id="goal-name" name="name" placeholder="Emergency fund" required />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="goal-target">Target amount</Label>
                  <Input id="goal-target" name="targetAmount" type="number" min="1" step="0.01" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="goal-current">Already saved</Label>
                  <Input id="goal-current" name="currentAmount" type="number" min="0" step="0.01" defaultValue="0" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="goal-date">Target date</Label>
                <Input id="goal-date" name="targetDate" type="date" />
              </div>
            </FormDialog>
          </CardHeader>
          <CardContent>
            {goals.length === 0 ? (
              <EmptyState
                icon={PiggyBank}
                title="No savings goals"
                description="Create a goal for something you are saving toward."
              />
            ) : (
              <div className="space-y-4">
                {goals.map((goal) => {
                  const progress = percent(goal.currentAmount, goal.targetAmount);
                  return (
                    <div key={goal.id}>
                      <div className="mb-1.5 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-navy-950">{goal.name}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {formatCurrency(goal.currentAmount, user.currency)} of{" "}
                            {formatCurrency(goal.targetAmount, user.currency)}
                            {goal.targetDate ? ` · ${formatDate(goal.targetDate, "MMM yyyy")}` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-0.5">
                          <FormDialog
                            triggerLabel="Add funds"
                            triggerVariant="ghost"
                            triggerSize="sm"
                            title={`Add funds to ${goal.name}`}
                            action={contributeToGoalAction}
                            submitLabel="Add funds"
                          >
                            <input type="hidden" name="id" value={goal.id} />
                            <div className="space-y-2">
                              <Label htmlFor={`goal-amount-${goal.id}`}>Amount</Label>
                              <Input id={`goal-amount-${goal.id}`} name="amount" type="number" min="0.01" step="0.01" required />
                            </div>
                          </FormDialog>
                          <ConfirmDelete
                            action={deleteSavingsGoalAction}
                            id={goal.id}
                            title="Delete this savings goal?"
                            description="The goal and its progress will be removed."
                          />
                        </div>
                      </div>
                      <Progress value={progress} />
                      <p className="mt-1 text-right text-[10px] text-muted-foreground">
                        {Math.round(progress)}%
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between space-y-0">
            <div>
              <CardTitle>Accounts</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">Balance totals update with linked transactions.</p>
            </div>
            <FormDialog
              triggerLabel="Add"
              triggerIcon="plus"
              title="Add an account"
              action={createAccountAction}
              submitLabel="Add account"
            >
              <div className="space-y-2">
                <Label htmlFor="account-name">Account name</Label>
                <Input id="account-name" name="name" placeholder="Main bank" required />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Select name="type" defaultValue="bank">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="bank">Bank</SelectItem>
                      <SelectItem value="cash">Cash</SelectItem>
                      <SelectItem value="credit">Credit</SelectItem>
                      <SelectItem value="investment">Investment</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="account-balance">Balance</Label>
                  <Input id="account-balance" name="balance" type="number" step="0.01" defaultValue="0" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="account-currency">Currency</Label>
                <Input id="account-currency" name="currency" defaultValue={user.currency} maxLength={3} required />
              </div>
            </FormDialog>
          </CardHeader>
          <CardContent>
            {accounts.length === 0 ? (
              <EmptyState
                icon={Building2}
                title="No accounts yet"
                description="Add a bank, cash or investment account to track balances."
              />
            ) : (
              <div className="space-y-3">
                {accounts.map((account) => (
                  <div key={account.id} className="flex items-center gap-3 rounded-xl border p-3">
                    <div className="rounded-lg bg-navy-50 p-2 text-navy-700">
                      <Landmark className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-navy-950">{account.name}</p>
                      <p className="text-[11px] capitalize text-muted-foreground">{account.type}</p>
                    </div>
                    <p className="text-sm font-semibold text-navy-950">
                      {formatCurrency(account.balance, account.currency)}
                    </p>
                    <ConfirmDelete
                      action={deleteAccountAction}
                      id={account.id}
                      title="Delete this account?"
                      description="Transactions will remain, but they will no longer be linked to this account."
                    />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
