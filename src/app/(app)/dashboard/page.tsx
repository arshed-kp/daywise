import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, lazy } from "react";
import {
  addDays,
  endOfDay,
  format,
  startOfDay,
  startOfMonth,
  subMonths
} from "date-fns";
import {
  ArrowRight,
  BellRing,
  CalendarDays,
  CheckCircle2,
  Circle,
  FileText,
  FolderLock,
  Inbox,
  PiggyBank,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet
} from "lucide-react";
import { toggleTaskAction } from "@/actions/tasks";
import { NewDashboard } from "@/components/dashboard/NewDashboard";
import type {
  AttentionLite,
  DocLite,
  GoalLite,
  MoneyLite,
  TaskLite,
  TimelineItem,
  TxLite,
  WeekDay
} from "@/components/dashboard/NewDashboard";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatTime, friendlyDay, formatDate, toDateInputValue } from "@/lib/dates";
import { formatCurrency, percent } from "@/lib/utils";
import type { FinanceChartPoint } from "@/lib/types";

const FinanceChart = lazy(() =>
  import("@/components/charts/finance-chart").then((mod) => ({
    default: mod.FinanceChart
  }))
);

function FinanceChartWrapper({
  data,
  currency
}: {
  data: FinanceChartPoint[];
  currency: string;
}) {
  return (
    <Suspense fallback={<div className="h-[270px] w-full animate-pulse bg-muted/30 rounded-xl" />}>
      <FinanceChart data={data} currency={currency} />
    </Suspense>
  );
}

export const metadata: Metadata = {
  title: "Dashboard"
};

export default async function DashboardPage({
  searchParams
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  if (process.env.NEW_DASHBOARD === "true" && params.view !== "classic") {
    const data = await loadNewDashboard(user.id, user.name, user.currency);
    return <NewDashboard {...data} />;
  }

  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);
  const monthStart = startOfMonth(now);
  const monthEnd = endOfDay(addDays(todayStart, 45));
  const sevenDayEnd = endOfDay(addDays(now, 7));
  const sixMonthStart = startOfMonth(subMonths(now, 5));
  const todayDateStr = toDateInputValue(now);

  const [
    todayTasks,
    todayTaskStats,
    openTasks,
    upcomingEvents,
    reminders,
    planItems,
    monthExpense,
    monthIncome,
    expenseByCategory,
    recentDocuments,
    expiringDocuments,
    goals,
    pendingInbox,
    trendData
  ] = await Promise.all([
    db.task.findMany({
      where: {
        userId: user.id,
        completed: false,
        dueDate: { lte: todayEnd }
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
      take: 6
    }),
    db.task.groupBy({
      by: ["completed"],
      where: {
        userId: user.id,
        dueDate: { gte: todayStart, lte: todayEnd }
      },
      _count: { id: true }
    }),
    db.task.count({ where: { userId: user.id, completed: false } }),
    db.event.findMany({
      where: { userId: user.id, start: { gte: now } },
      orderBy: { start: "asc" },
      take: 4
    }),
    db.reminder.findMany({
      where: { userId: user.id, completed: false },
      orderBy: { remindAt: "asc" },
      take: 4
    }),
    db.planItem.findMany({
      where: { userId: user.id, date: todayDateStr },
      orderBy: { time: "asc" }
    }),
    db.expense.aggregate({
      where: { userId: user.id, date: { gte: monthStart, lte: endOfDay(now) } },
      _sum: { amount: true }
    }),
    db.income.aggregate({
      where: { userId: user.id, date: { gte: monthStart, lte: endOfDay(now) } },
      _sum: { amount: true }
    }),
    db.expense.groupBy({
      by: ["category"],
      where: { userId: user.id, date: { gte: monthStart, lte: endOfDay(now) } },
      _sum: { amount: true }
    }),
    db.document.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 4
    }),
    db.document.findMany({
      where: {
        userId: user.id,
        expiryDate: { not: null, lte: monthEnd, gte: todayStart }
      },
      orderBy: { expiryDate: "asc" },
      take: 4
    }),
    db.savingsGoal.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 3
    }),
    db.inboxItem.count({ where: { userId: user.id, status: "pending" } }),
    db.$transaction([
      db.income.groupBy({
        by: ["date"],
        where: { userId: user.id, date: { gte: sixMonthStart } },
        _sum: { amount: true },
        orderBy: { date: "asc" }
      }),
      db.expense.groupBy({
        by: ["date"],
        where: { userId: user.id, date: { gte: sixMonthStart } },
        _sum: { amount: true },
        orderBy: { date: "asc" }
      })
    ])
  ]);

  const todayTotal = todayTaskStats.find((s) => s.completed === false)?._count.id ?? 0;
  const todayCompleted = todayTaskStats.find((s) => s.completed === true)?._count.id ?? 0;
  const upcomingEventCount = upcomingEvents.length;
  const reminderCount = reminders.filter((r) => r.remindAt <= sevenDayEnd).length;
  const [trendIncomes, trendExpenses] = trendData;

  const monthlyExpense = monthExpense._sum.amount ?? 0;
  const monthlyIncome = monthIncome._sum.amount ?? 0;
  const cashflow = monthlyIncome - monthlyExpense;
  const taskProgress = percent(todayCompleted, todayTotal);
  const firstName = user.name.split(" ")[0];
  const hour = now.getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : hour < 21 ? "Good evening" : "Good night";

  const monthKeys = Array.from({ length: 6 }, (_, index) =>
    format(subMonths(now, 5 - index), "yyyy-MM")
  );
  const chartData: FinanceChartPoint[] = monthKeys.map((key) => {
    const income = trendIncomes
      .filter((item) => format(item.date, "yyyy-MM") === key)
      .reduce((sum, item) => sum + (item._sum?.amount ?? 0), 0);
    const expense = trendExpenses
      .filter((item) => format(item.date, "yyyy-MM") === key)
      .reduce((sum, item) => sum + (item._sum?.amount ?? 0), 0);
    return {
      month: format(new Date(`${key}-01T00:00:00`), "MMM"),
      income,
      expense
    };
  });

  const topCategories = expenseByCategory
    .map((item) => ({ category: item.category, amount: item._sum.amount ?? 0 }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 3);

  function buildMotivationalLine(): string {
    const pendingTasks = todayTasks.length;
    const eventsToday = upcomingEvents.filter((e) => e.start <= todayEnd).length;
    const activeReminders = reminders.filter((r) => r.remindAt <= todayEnd).length;
    const planCount = planItems.length;
    const donePlanCount = planItems.filter((p) => p.done).length;
    const pendingPlanCount = planCount - donePlanCount;

    const hasTasks = pendingTasks > 0 || pendingPlanCount > 0;
    const hasEvents = eventsToday > 0;
    const hasReminders = activeReminders > 0;

    if (!hasTasks && !hasEvents && !hasReminders) {
      return "A clean slate today — perfect time to start something new.";
    }

    const parts: string[] = [];

    if (pendingPlanCount > 0) {
      parts.push(`${pendingPlanCount} to-do${pendingPlanCount > 1 ? "s" : ""}`);
    }
    if (pendingTasks > 0) {
      parts.push(`${pendingTasks} task${pendingTasks > 1 ? "s" : ""}`);
    }
    if (hasEvents) {
      parts.push(`${eventsToday} event${eventsToday > 1 ? "s" : ""}`);
    }
    if (hasReminders) {
      parts.push(`${activeReminders} reminder${activeReminders > 1 ? "s" : ""}`);
    }

    const summary = parts.join(", ");

    const motivators = [
      `You've got ${summary} lined up — let's make it happen.`,
      `${summary} on deck. You're ready for this.`,
      `Today brings ${summary}. One step at a time.`,
      `${summary} waiting. You've got this.`,
      `A day with ${summary}. Let's own it.`
    ];

    return motivators[Math.floor(Math.random() * motivators.length)];
  }

  const dynamicDescription = buildMotivationalLine();

  return (
    <div className="page-shell">
      <PageHeader
        title={`${greeting}, ${firstName}`}
        description={dynamicDescription}
      >
        <Button variant="outline" asChild>
          <Link href="/calendar">
            <CalendarDays className="h-4 w-4" />
            Open calendar
          </Link>
        </Button>
        <Button asChild>
          <Link href="/assistant">
            <Sparkles className="h-4 w-4" />
            Ask assistant
          </Link>
        </Button>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Today's focus"
          value={`${todayCompleted}/${todayTotal}`}
          hint={`${openTasks} open task${openTasks === 1 ? "" : "s"} in total`}
          icon={CheckCircle2}
          tone="blue"
        />
        <StatCard
          label="Income this month"
          value={formatCurrency(monthlyIncome, user.currency)}
          hint="Recorded income for the current month"
          icon={TrendingUp}
          tone="green"
        />
        <StatCard
          label="Spending this month"
          value={formatCurrency(monthlyExpense, user.currency)}
          hint="Recorded expenses for the current month"
          icon={TrendingDown}
          tone="rose"
        />
        <StatCard
          label="Needs attention"
          value={`${pendingInbox}`}
          hint={`${reminderCount} reminder${reminderCount === 1 ? "" : "s"} in the next 7 days`}
          icon={Inbox}
          tone="amber"
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-start justify-between space-y-0">
            <div>
              <CardTitle>Income and expenses</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Last six months of recorded money activity.
              </p>
            </div>
            <Badge variant="secondary">{format(now, "MMM yyyy")}</Badge>
          </CardHeader>
          <CardContent>
            <FinanceChartWrapper data={chartData} currency={user.currency} />
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#32669d]" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#93c5fd]" />
                Expenses
              </span>
              {topCategories.length > 0 ? (
                <span className="ml-auto">
                  Top spend:{" "}
                  <span className="font-medium text-foreground">
                    {topCategories[0].category}
                  </span>
                </span>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Daily summary</CardTitle>
            <p className="text-xs text-muted-foreground">A small snapshot of today.</p>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Tasks due today</span>
                <span className="font-semibold text-navy-950">
                  {todayCompleted}/{todayTotal}
                </span>
              </div>
              <Progress value={taskProgress} />
            </div>

            <div className="space-y-3 text-sm">
              <SummaryRow
                icon={CalendarDays}
                label="Upcoming events"
                value={String(upcomingEventCount)}
              />
              <SummaryRow
                icon={BellRing}
                label="Reminders next 7 days"
                value={String(reminderCount)}
              />
              <SummaryRow
                icon={Inbox}
                label="Items to review"
                value={String(pendingInbox)}
              />
              <SummaryRow
                icon={Wallet}
                label="Monthly cashflow"
                value={formatCurrency(cashflow, user.currency)}
                valueClassName={cashflow >= 0 ? "text-emerald-600" : "text-rose-600"}
              />
            </div>

            {pendingInbox > 0 ? (
              <Link
                href="/inbox"
                className="flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50/70 px-3 py-2.5 text-xs font-medium text-blue-800 transition-colors hover:bg-blue-50"
              >
                Review suggested actions
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <div className="rounded-xl border border-dashed bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
                Inbox is clear. You are all caught up.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-start justify-between space-y-0">
            <div>
              <CardTitle>Today&apos;s tasks</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Due today or carried over. Check one off to keep moving.
              </p>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/tasks">
                All tasks
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {todayTasks.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="Nothing due today"
                description="Your task list is clear. Add something only if it genuinely matters."
                action={
                  <Button size="sm" variant="outline" asChild>
                    <Link href="/tasks">Add a task</Link>
                  </Button>
                }
              />
            ) : (
              <div className="divide-y">
                {todayTasks.map((task) => {
                  const overdue = task.dueDate && task.dueDate < todayStart;
                  return (
                    <form key={task.id} action={toggleTaskAction}>
                      <input type="hidden" name="id" value={task.id} />
                      <button
                        type="submit"
                        className="group flex w-full items-start gap-3 py-3 text-left first:pt-0 last:pb-0"
                        aria-label={`Complete ${task.title}`}
                      >
                        <Circle className="mt-0.5 h-5 w-5 shrink-0 text-slate-300 transition-colors group-hover:text-primary" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-navy-950">
                            {task.title}
                          </span>
                          <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            {task.dueDate ? (
                              <span className={overdue ? "text-rose-600" : undefined}>
                                {friendlyDay(task.dueDate)}
                              </span>
                            ) : null}
                            {task.category ? <span>{task.category}</span> : null}
                            <Badge
                              variant={
                                task.priority === "high"
                                  ? "rose"
                                  : task.priority === "low"
                                    ? "muted"
                                    : "blue"
                              }
                              className="px-1.5 py-0 text-[10px]"
                            >
                              {task.priority}
                            </Badge>
                          </span>
                        </span>
                      </button>
                    </form>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between space-y-0">
            <div>
              <CardTitle>Upcoming events</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">Your next scheduled moments.</p>
            </div>
            <Button variant="ghost" size="icon" asChild>
              <Link href="/calendar" aria-label="Open calendar">
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {upcomingEvents.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="No events yet"
                description="Add birthdays, appointments or plans when you need them."
              />
            ) : (
              <div className="space-y-3">
                {upcomingEvents.map((event) => (
                  <Link
                    key={event.id}
                    href="/calendar"
                    className="flex items-start gap-3 rounded-xl border p-3 transition-colors hover:bg-muted/50"
                  >
                    <div className="flex w-11 shrink-0 flex-col items-center rounded-lg bg-blue-50 px-2 py-1.5 text-blue-800">
                      <span className="text-[10px] font-semibold uppercase">
                        {format(event.start, "MMM")}
                      </span>
                      <span className="text-base font-semibold leading-none">
                        {format(event.start, "d")}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-navy-950">{event.title}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {event.allDay ? "All day" : formatTime(event.start)}
                        {event.location ? ` · ${event.location}` : ""}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex-row items-start justify-between space-y-0">
            <CardTitle>Reminders</CardTitle>
            <Button variant="ghost" size="icon" asChild>
              <Link href="/reminders" aria-label="Open reminders">
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {reminders.length === 0 ? (
              <EmptyState
                icon={BellRing}
                title="No reminders"
                description="Set a gentle nudge for bills, renewals or important dates."
              />
            ) : (
              <div className="space-y-3">
                {reminders.map((reminder) => {
                  const overdue = reminder.remindAt < now;
                  return (
                    <div key={reminder.id} className="flex items-start gap-3">
                      <div className="mt-0.5 rounded-lg bg-amber-50 p-2 text-amber-700">
                        <BellRing className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-navy-950">
                          {reminder.title}
                        </p>
                        <p className={overdue ? "mt-0.5 text-xs text-rose-600" : "mt-0.5 text-xs text-muted-foreground"}>
                          {friendlyDay(reminder.remindAt)} at {formatTime(reminder.remindAt)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between space-y-0">
            <CardTitle>Documents</CardTitle>
            <Button variant="ghost" size="icon" asChild>
              <Link href="/documents" aria-label="Open documents">
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {expiringDocuments.length > 0 ? (
              <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="text-xs font-semibold text-amber-800">
                  Expiring soon
                </p>
                <p className="mt-1 text-xs text-amber-700">
                  {expiringDocuments.length} document
                  {expiringDocuments.length === 1 ? "" : "s"} need attention within 45 days.
                </p>
              </div>
            ) : null}

            {recentDocuments.length === 0 ? (
              <EmptyState
                icon={FolderLock}
                title="No documents yet"
                description="Upload IDs, policies and bills to keep them searchable and safe."
              />
            ) : (
              <div className="space-y-3">
                {recentDocuments.slice(0, 3).map((document) => (
                  <Link
                    key={document.id}
                    href={`/documents/${document.id}`}
                    className="flex items-center gap-3 rounded-xl px-1 py-1 transition-colors hover:bg-muted/50"
                  >
                    <div className="rounded-lg bg-blue-50 p-2 text-blue-700">
                      <FileText className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-navy-950">
                        {document.title}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {document.category} · {formatDate(document.createdAt, "d MMM")}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between space-y-0">
            <CardTitle>Savings goals</CardTitle>
            <Button variant="ghost" size="icon" asChild>
              <Link href="/money" aria-label="Open money">
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {goals.length === 0 ? (
              <EmptyState
                icon={PiggyBank}
                title="No savings goals"
                description="Create a goal for the next thing you are saving toward."
                action={
                  <Button size="sm" variant="outline" asChild>
                    <Link href="/money">Set a goal</Link>
                  </Button>
                }
              />
            ) : (
              <div className="space-y-4">
                {goals.map((goal) => {
                  const progress = percent(goal.currentAmount, goal.targetAmount);
                  return (
                    <div key={goal.id}>
                      <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                        <span className="truncate font-medium text-navy-950">
                          {goal.name}
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {Math.round(progress)}%
                        </span>
                      </div>
                      <Progress value={progress} />
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        {formatCurrency(goal.currentAmount, user.currency, {
                          maximumFractionDigits: 0
                        })}{" "}
                        of {formatCurrency(goal.targetAmount, user.currency, {
                          maximumFractionDigits: 0
                        })}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

async function loadNewDashboard(userId: string, userName: string, currency: string) {
  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);
  const monthStart = startOfMonth(now);
  const weekEnd = endOfDay(addDays(now, 7));
  const docWindowEnd = endOfDay(addDays(now, 30));

  const [
    todayTasksRaw,
    overdueReminders,
    inboxCount,
    expiringDocsRaw,
    monthIncome,
    monthExpense,
    expenseByCategory,
    weekExpenses,
    events,
    reminders,
    bills,
    goals,
    recentExpenses,
    recentIncomes
  ] = await Promise.all([
    db.task.findMany({
      where: { userId, dueDate: { gte: todayStart, lte: todayEnd } },
      orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }]
    }),
    db.reminder.findMany({
      where: { userId, completed: false, remindAt: { lt: now } },
      orderBy: { remindAt: "asc" },
      take: 20
    }),
    db.inboxItem.count({ where: { userId, status: "pending" } }),
    db.document.findMany({
      where: { userId, expiryDate: { not: null, gte: todayStart, lte: docWindowEnd } },
      orderBy: { expiryDate: "asc" },
      take: 6
    }),
    db.income.aggregate({
      where: { userId, date: { gte: monthStart, lte: todayEnd } },
      _sum: { amount: true }
    }),
    db.expense.aggregate({
      where: { userId, date: { gte: monthStart, lte: todayEnd } },
      _sum: { amount: true }
    }),
    db.expense.groupBy({
      by: ["category"],
      where: { userId, date: { gte: monthStart, lte: todayEnd } },
      _sum: { amount: true }
    }),
    db.expense.findMany({
      where: { userId, date: { gte: startOfDay(addDays(now, -6)), lte: todayEnd } },
      select: { amount: true, date: true }
    }),
    db.event.findMany({
      where: { userId, start: { gte: now, lte: weekEnd } },
      orderBy: { start: "asc" },
      take: 20
    }),
    db.reminder.findMany({
      where: { userId, completed: false, remindAt: { gte: now, lte: weekEnd } },
      orderBy: { remindAt: "asc" },
      take: 20
    }),
    db.reminder.findMany({
      where: { userId, completed: false, type: "bill", remindAt: { gte: now, lte: weekEnd } },
      orderBy: { remindAt: "asc" },
      take: 10
    }),
    db.savingsGoal.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 1
    }),
    db.expense.findMany({
      where: { userId },
      orderBy: { date: "desc" },
      take: 3,
      select: { id: true, title: true, amount: true, date: true }
    }),
    db.income.findMany({
      where: { userId },
      orderBy: { date: "desc" },
      take: 3,
      select: { id: true, title: true, amount: true, date: true }
    })
  ]);

  const todayTasks: TaskLite[] = todayTasksRaw.map((t) => ({
    id: t.id,
    title: t.title,
    done: t.completed
  }));

  const attention: AttentionLite = {
    overdueCount: overdueReminders.length,
    overdueSample: overdueReminders.slice(0, 3).map((r) => r.title),
    inboxCount,
    expiringCount: expiringDocsRaw.length
  };

  const income = monthIncome._sum.amount ?? 0;
  const spent = monthExpense._sum.amount ?? 0;
  const left = income - spent;
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = Math.max(1, daysInMonth - now.getDate() + 1);
  const topCat =
    expenseByCategory
      .map((c) => ({ category: c.category, amount: c._sum.amount ?? 0 }))
      .sort((a, b) => b.amount - a.amount)[0]?.category ?? null;

  const daily = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(now, -6 + i);
    const key = format(day, "yyyy-MM-dd");
    const value = weekExpenses
      .filter((e) => format(e.date, "yyyy-MM-dd") === key)
      .reduce((sum, e) => sum + e.amount, 0);
    return { label: format(day, "EEEEE"), value };
  });

  const categories = expenseByCategory
    .map((c) => ({ name: c.category, amount: c._sum.amount ?? 0 }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 3);

  const money: MoneyLite = {
    income,
    spent,
    left,
    safePerDay: left / daysLeft,
    topCategory: topCat,
    categories,
    daily
  };

  const seen = new Set<string>();
  const comingUp: TimelineItem[] = [];
  const pushItem = (item: TimelineItem) => {
    const key = `${item.title}|${item.when}`;
    if (seen.has(key)) return;
    seen.add(key);
    comingUp.push(item);
  };
  for (const e of events) {
    const d = daysFromNow(e.start);
    pushItem({
      id: `e-${e.id}`,
      title: e.title,
      when: d === 0 ? "Today" : d === 1 ? "Tomorrow" : `In ${d} days`,
      kind: "event",
      color: "blue"
    });
  }
  for (const r of reminders) {
    if (r.type === "bill") continue;
    const d = daysFromNow(r.remindAt);
    pushItem({
      id: `r-${r.id}`,
      title: r.title,
      when: d === 0 ? "Today" : d === 1 ? "Tomorrow" : `In ${d} days`,
      kind: "reminder",
      color: "amber"
    });
  }
  for (const b of bills) {
    const d = daysFromNow(b.remindAt);
    pushItem({
      id: `b-${b.id}`,
      title: b.title,
      when: d === 0 ? "Today" : d === 1 ? "Tomorrow" : `In ${d} days`,
      kind: "bill",
      color: "green"
    });
  }
  for (const doc of expiringDocsRaw) {
    if (!doc.expiryDate) continue;
    const d = daysFromNow(doc.expiryDate);
    if (d > 7) continue;
    pushItem({
      id: `d-${doc.id}`,
      title: doc.title,
      when: d < 0 ? "Overdue" : d === 0 ? "Today" : `In ${d} days`,
      kind: "document",
      color: "rose"
    });
  }
  comingUp.sort((a, b) => a.when.localeCompare(b.when));

  const week: WeekDay[] = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(now, i);
    const key = format(day, "yyyy-MM-dd");
    const busy =
      events.some((e) => format(e.start, "yyyy-MM-dd") === key) ||
      reminders.some((r) => format(r.remindAt, "yyyy-MM-dd") === key);
    return {
      iso: key,
      label: format(day, "EEEEE"),
      dayNum: format(day, "d"),
      busy
    };
  });

  const goal: GoalLite = goals[0]
    ? {
        name: goals[0].name,
        current: goals[0].currentAmount,
        target: goals[0].targetAmount
      }
    : null;

  const expiringDocs: DocLite[] = expiringDocsRaw.map((d) => ({
    id: d.id,
    title: d.title,
    when: d.expiryDate ? friendlyDay(d.expiryDate) : ""
  }));

  const recentTx: TxLite[] = [
    ...recentExpenses.map((e) => ({ id: `x-${e.id}`, title: e.title, amount: e.amount, kind: "out" as const, date: e.date })),
    ...recentIncomes.map((i) => ({ id: `i-${i.id}`, title: i.title, amount: i.amount, kind: "in" as const, date: i.date }))
  ]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, 3)
    .map((t) => ({ id: t.id, title: t.title, amount: t.amount, kind: t.kind }));

  const hour = now.getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : hour < 21 ? "Good evening" : "Good night";
  const firstName = userName.split(" ")[0];
  const doneToday = todayTasks.filter((t) => t.done).length;
  const totalToday = todayTasks.length;
  const nextEvent = events[0];

  let sentence: string;
  if (totalToday === 0 && events.length === 0) {
    sentence = "Your day is free. Add one small thing to get started.";
  } else if (totalToday > 0 && doneToday === totalToday) {
    sentence = "All done for today. Well done! Enjoy your free time.";
  } else if (doneToday === 0 && totalToday > 0) {
    sentence = `A fresh day. ${totalToday} task${totalToday === 1 ? "" : "s"} ${totalToday === 1 ? "is" : "are"} waiting, and the first one is the easiest.`;
  } else {
    const more = totalToday - doneToday;
    sentence = `Great start! You have already finished ${doneToday} task${doneToday === 1 ? "" : "s"}. Just ${more} more and today is done.`;
  }
  if (nextEvent && totalToday > 0 && doneToday < totalToday) {
    sentence += ` The ${nextEvent.title} on ${format(nextEvent.start, "d MMM")} is coming up.`;
  }
  if (sentence !== "All done for today. Well done! Enjoy your free time." && sentence !== "Your day is free. Add one small thing to get started.") {
    sentence += " Let's make it a good day.";
  }

  const reminderNudge = overdueReminders.length > 0 ? overdueReminders.length : null;

  let nextLabel: string | null = null;
  const timedToday: Date[] = [
    ...events.filter((e) => !e.allDay).map((e) => new Date(e.start)),
    ...reminders.map((r) => new Date(r.remindAt))
  ]
    .filter((d) => d.getTime() > now.getTime() && sameDay(d, now))
    .sort((a, b) => a.getTime() - b.getTime());
  if (timedToday[0]) {
    const mins = Math.round((timedToday[0].getTime() - now.getTime()) / 60000);
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    const span = h > 0 ? `${h} h${m > 0 ? ` ${m} min` : ""}` : `${m} min`;
    const src =
      events.find((e) => !e.allDay && new Date(e.start).getTime() === timedToday[0].getTime())?.title ??
      reminders.find((r) => new Date(r.remindAt).getTime() === timedToday[0].getTime())?.title;
    nextLabel = src ? `${src} in ${span}` : `in ${span}`;
  }

  return {
    firstName,
    greeting,
    sentence,
    reminderNudge,
    nextLabel,
    todayTasks,
    attention,
    money,
    comingUp,
    week,
    goal,
    expiringDocs,
    recentTx,
    currency
  };
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function daysFromNow(date: Date): number {
  const a = startOfDay(date).getTime();
  const b = startOfDay(new Date()).getTime();
  return Math.round((a - b) / (24 * 60 * 60 * 1000));
}

function SummaryRow({
  icon: Icon,
  label,
  value,
  valueClassName
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <Icon className="h-4 w-4 text-muted-foreground" />
      <span className="flex-1 text-muted-foreground">{label}</span>
      <span className={valueClassName ?? "font-medium text-navy-950"}>{value}</span>
    </div>
  );
}
