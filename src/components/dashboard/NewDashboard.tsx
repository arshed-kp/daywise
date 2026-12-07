"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BellRing,
  CalendarDays,
  CheckCircle2,
  Circle,
  FileText,
  Inbox,
  NotebookPen,
  PiggyBank,
  Plus,
  Receipt,
  TrendingDown,
  TrendingUp,
  Wallet
} from "lucide-react";
import { toggleTaskAction } from "@/actions/tasks";
import { UniversalAddDialog } from "@/components/layout/universal-add";
import { BackgroundGlows } from "@/components/dashboard/BackgroundGlows";
import { TimeStrip } from "@/components/dashboard/TimeStrip";
import { MenuGlance } from "@/components/dashboard/MenuGlance";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatCurrency, cn } from "@/lib/utils";

export type TaskLite = { id: string; title: string; done: boolean };
export type TimelineItem = {
  id: string;
  title: string;
  when: string;
  kind: "event" | "reminder" | "bill" | "document";
  color: "blue" | "amber" | "rose" | "green";
};
export type WeekDay = { iso: string; label: string; dayNum: string; busy: boolean };
export type MoneyLite = {
  income: number;
  spent: number;
  left: number;
  safePerDay: number;
  topCategory: string | null;
  categories: { name: string; amount: number }[];
  daily: { label: string; value: number }[];
};
export type GoalLite = { name: string; current: number; target: number } | null;
export type DocLite = { id: string; title: string; when: string };
export type TxLite = { id: string; title: string; amount: number; kind: "in" | "out" };
export type AttentionLite = {
  overdueCount: number;
  overdueSample: string[];
  inboxCount: number;
  expiringCount: number;
};

const kindColor: Record<TimelineItem["kind"], string> = {
  event: "bg-blue-100 text-blue-600",
  reminder: "bg-amber-100 text-amber-600",
  bill: "bg-emerald-100 text-emerald-600",
  document: "bg-rose-100 text-rose-600"
};

const kindIcon: Record<TimelineItem["kind"], typeof BellRing> = {
  event: CalendarDays,
  reminder: BellRing,
  bill: Receipt,
  document: FileText
};

function SeeAll({ href, label = "See all" }: { href: string; label?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
    >
      {label}
      <ArrowRight className="h-3 w-3" />
    </Link>
  );
}

function CardShell({
  title,
  icon: Icon,
  href,
  accent,
  delay = 0,
  children
}: {
  title: string;
  icon: typeof BellRing;
  href: string;
  accent: string;
  delay?: number;
  children: React.ReactNode;
}) {
  return (
    <div className="dw-rise h-full" style={{ animationDelay: `${delay}ms` }}>
      <Card className="flex h-full flex-col shadow-soft transition-all duration-200 hover:-translate-y-[3px] hover:shadow-lg">
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <span className={cn("rounded-lg p-1.5", accent)}>
              <Icon className="h-3.5 w-3.5" />
            </span>
            {title}
          </CardTitle>
          <SeeAll href={href} />
        </CardHeader>
        <CardContent className="flex-1">{children}</CardContent>
      </Card>
    </div>
  );
}

export function NewDashboard({
  firstName,
  greeting,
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
}: {
  firstName: string;
  greeting: string;
  reminderNudge: number | null;
  nextLabel: string | null;
  todayTasks: TaskLite[];
  attention: AttentionLite;
  money: MoneyLite;
  comingUp: TimelineItem[];
  week: WeekDay[];
  goal: GoalLite;
  expiringDocs: DocLite[];
  recentTx: TxLite[];
  currency: string;
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [addKind, setAddKind] = useState("task");

  const openAdd = (kind: string) => {
    setAddKind(kind);
    setAddOpen(true);
  };

  const doneCount = todayTasks.filter((t) => t.done).length;
  const total = todayTasks.length;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
  const needsAttention = attention.overdueCount + attention.inboxCount;
  const overspent = money.left < 0;
  const maxDaily = Math.max(1, ...money.daily.map((d) => d.value));

  const quickAdds: { label: string; kind: string; icon: typeof BellRing; tone: string }[] = [
    { label: "Task", kind: "task", icon: CheckCircle2, tone: "text-blue-600" },
    { label: "Reminder", kind: "reminder", icon: BellRing, tone: "text-amber-600" },
    { label: "Note", kind: "note", icon: NotebookPen, tone: "text-yellow-600" },
    { label: "Expense", kind: "expense", icon: Wallet, tone: "text-rose-600" }
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="page-shell space-y-5"
    >
      <BackgroundGlows />
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-navy-950">
            {greeting}, {firstName}
          </h1>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">Your day is ready &mdash; tasks, reminders and calendar are all lined up. Let&apos;s make it a good one.</p>
          {reminderNudge ? (
            <Link
              href="/reminders"
              className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              You can clear {reminderNudge} old reminder{reminderNudge === 1 ? "" : "s"} in one tap.
            </Link>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <Link
            href="/dashboard?view=classic"
            className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
          >
            Classic view
          </Link>
        </div>
      </div>

      <TimeStrip nextLabel={nextLabel} />

      <div className="flex flex-wrap gap-2">
        {quickAdds.map((q) => (
          <Button
            key={q.kind}
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => openAdd(q.kind)}
          >
            <q.icon className={cn("h-4 w-4", q.tone)} />
            {q.label}
          </Button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <CardShell title="Today" icon={CheckCircle2} href="/tasks" accent="bg-blue-50 text-blue-600" delay={0}>
          <div className="relative">
            {/* Paper texture overlay */}
            <div className="pointer-events-none absolute inset-0 opacity-[0.025] bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MDAiIGhlaWdodD0iNDAwIj48ZmlsdGVyIGlkPSJub2lzZSIgeD0iMCIgeT0iMCI+PGZlVHVyYnVsZW5jZSBiYXNlRnJlcXVlbmN5PSIwLjkiIG51bU9jdGF2ZXM9IjE1IiBzdGl0Y2hUaWxlcz0ic3RpdGNoIi8+PGZlQ29sb3JNYXRyaXggdHlwZT0ic2F0dXJhdGUiIHZhbHVlcz0iMCIvPjwvZmlsdGVyPjxyZWN0IHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiIGZpbHRlcj0idXJsKCNub2lzZSkiLz48L3N2Zz4=')]" />

            {/* Binder clips at top */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 flex gap-8 pt-2 pointer-events-none z-10">
              {[1, 2].map((i) => (
                <div key={i} className="relative">
                  <div className="w-8 h-2.5 rounded-t-[4px] bg-gradient-to-b from-slate-200 via-slate-100 to-slate-300 border border-slate-300 shadow-[0_2px_4px_rgba(0,0,0,0.15)]" />
                  <div className="absolute left-1/2 -translate-x-1/2 top-[2px] w-1.5 h-1.5 rounded-full bg-slate-400/60" />
                </div>
              ))}
            </div>

            {/* Punched holes on left edge */}
            <div className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 flex flex-col items-center gap-8 py-12 z-10">
              {[1, 2, 3].map((i) => (
                <div key={i} className="relative w-3 h-3">
                  <div className="w-3 h-3 rounded-full bg-slate-200 border border-slate-300 shadow-inner" />
                  <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white/80" />
                </div>
              ))}
            </div>

            <div className="p-4 pl-12 relative z-5 space-y-2">
              {total > 0 ? (
                <div className="mb-2 flex items-center gap-3">
                  <div
                    className="relative flex h-12 w-12 items-center justify-center rounded-full"
                    style={{
                      background: `conic-gradient(#F2C200 ${pct}%, #e5e7eb ${pct}% 100%)`
                    }}
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-card text-[10px] font-semibold text-navy-950">
                      {doneCount}/{total}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {doneCount} of {total} done
                  </p>
                </div>
              ) : null}

              {todayTasks.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">Your day is free.</p>
              ) : (
                <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
                  {todayTasks.map((t) => (
                    <form key={t.id} action={toggleTaskAction}>
                      <input type="hidden" name="id" value={t.id} />
                      <button
                        type="submit"
                        className="group flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-left hover:bg-muted/50"
                        aria-label={t.done ? `Reopen ${t.title}` : `Complete ${t.title}`}
                      >
                        {t.done ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                        ) : (
                          <Circle className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-primary" />
                        )}
                        <span className={cn("min-w-0 flex-1 truncate text-sm", t.done && "line-through text-muted-foreground")}>
                          {t.title}
                        </span>
                      </button>
                    </form>
                  ))}
                </div>
              )}

              <div className="mt-2 pt-2 border-t border-yellow-200">
                <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => openAdd("task")}>
                  <Plus className="h-3.5 w-3.5" /> Add task
                </Button>
              </div>
            </div>
          </div>
        </CardShell>

        <CardShell title="Needs attention" icon={Inbox} href="/inbox" accent="bg-rose-50 text-rose-600" delay={50}>
          {needsAttention === 0 && attention.expiringCount === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">All caught up</p>
          ) : (
            <div className="space-y-2 text-xs">
              {attention.overdueCount > 0 ? (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-rose-50 px-2.5 py-2">
                  <span className="font-medium text-rose-700">{attention.overdueCount} overdue</span>
                  <Link href="/reminders" className="text-[11px] font-medium text-rose-600 hover:underline">
                    Review
                  </Link>
                </div>
              ) : null}
              {attention.inboxCount > 0 ? (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-amber-50 px-2.5 py-2">
                  <span className="font-medium text-amber-700">{attention.inboxCount} to review</span>
                  <Link href="/inbox" className="text-[11px] font-medium text-amber-600 hover:underline">
                    Open
                  </Link>
                </div>
              ) : null}
              {attention.expiringCount > 0 ? (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-orange-50 px-2.5 py-2">
                  <span className="font-medium text-orange-700">
                    {attention.expiringCount} document{attention.expiringCount === 1 ? "" : "s"} expiring
                  </span>
                  <Link href="/documents" className="text-[11px] font-medium text-orange-600 hover:underline">
                    View
                  </Link>
                </div>
              ) : null}
            </div>
          )}
        </CardShell>

        <CardShell title="Money this month" icon={Wallet} href="/money" accent="bg-emerald-50 text-emerald-600" delay={100}>
          <div className="space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <TrendingUp className="h-3 w-3 text-emerald-500" /> In
              </span>
              <span className="font-medium text-navy-950">{formatCurrency(money.income, currency)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <TrendingDown className="h-3 w-3 text-rose-500" /> Spent
              </span>
              <span className="font-medium text-navy-950">{formatCurrency(money.spent, currency)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Left</span>
              <span className={cn("font-semibold", overspent ? "text-rose-600" : "text-emerald-600")}>
                {formatCurrency(money.left, currency)}
              </span>
            </div>
          </div>
          <p className={cn("mt-2 text-[11px] font-medium", overspent ? "text-rose-600" : "text-emerald-600")}>
            {overspent
              ? `You are ${formatCurrency(Math.abs(money.left), currency)} over this month.`
              : `You have ${formatCurrency(money.left, currency)} left this month.`}
          </p>
          {total > 0 || money.daily.length > 0 ? (
            <p className="mt-1 text-[11px] text-muted-foreground">
              About {formatCurrency(money.safePerDay, currency)} per day left.
            </p>
          ) : null}
          {money.daily.length > 0 ? (
            <div className="mt-3 flex h-12 items-end gap-1">
              {money.daily.map((d) => (
                <div key={d.label} className="flex flex-1 flex-col items-center gap-1">
                  <div
                    className="w-full rounded-sm bg-yellow-300"
                    style={{ height: `${Math.max(4, (d.value / maxDaily) * 100)}%` }}
                    title={d.label}
                  />
                </div>
              ))}
            </div>
          ) : null}
          {money.categories.length > 0 ? (
            <div className="mt-3 space-y-1.5">
              {money.categories.slice(0, 3).map((c) => {
                const maxCat = Math.max(1, ...money.categories.map((x) => x.amount));
                return (
                  <div key={c.name}>
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-muted-foreground">{c.name}</span>
                      <span className="font-medium text-navy-950">{formatCurrency(c.amount, currency)}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-emerald-400"
                        style={{ width: `${(c.amount / maxCat) * 100}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </CardShell>

        <CardShell title="Coming up" icon={CalendarDays} href="/calendar" accent="bg-blue-50 text-blue-600" delay={150}>
          {comingUp.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">Nothing in the next 7 days.</p>
          ) : (
            <div className="space-y-2">
              {comingUp.slice(0, 5).map((item) => {
                const Icon = kindIcon[item.kind];
                return (
                  <div key={item.id} className="flex items-center gap-2">
                    <span className={cn("rounded-lg p-1.5", kindColor[item.kind])}>
                      <Icon className="h-3 w-3" />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-xs text-navy-950">{item.title}</span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">{item.when}</span>
                  </div>
                );
              })}
            </div>
          )}
        </CardShell>
      </div>

      <MenuGlance />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="shadow-soft">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <span className="rounded-lg bg-blue-50 p-1.5 text-blue-600">
                <CalendarDays className="h-3.5 w-3.5" />
              </span>
              This week
            </CardTitle>
            <SeeAll href="/calendar" />
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-1">
              {week.map((d) => (
                <Link
                  key={d.iso}
                  href={`/calendar?month=${d.iso.slice(0, 7)}`}
                  className="flex flex-col items-center gap-1 rounded-lg py-2 hover:bg-muted/50"
                >
                  <span className="text-[10px] text-muted-foreground">{d.label}</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium text-navy-950">
                    {d.dayNum}
                  </span>
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      d.busy ? "bg-blue-500" : "bg-transparent"
                    )}
                  />
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-soft">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <span className="rounded-lg bg-emerald-50 p-1.5 text-emerald-600">
                <PiggyBank className="h-3.5 w-3.5" />
              </span>
              Savings goal
            </CardTitle>
            <SeeAll href="/money" />
          </CardHeader>
          <CardContent>
            {goal ? (
              goal.target > 0 ? (
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-navy-950">{goal.name}</span>
                    <span className="text-muted-foreground">
                      {Math.round((goal.current / goal.target) * 100)}%
                    </span>
                  </div>
                  <Progress value={(goal.current / goal.target) * 100} />
                  <p className="mt-1.5 text-[11px] text-muted-foreground">
                    {formatCurrency(goal.current, currency)} of {formatCurrency(goal.target, currency)}
                  </p>
                </div>
              ) : null
            ) : (
              <p className="py-4 text-center text-xs text-muted-foreground">No savings goal yet.</p>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-soft">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <span className="rounded-lg bg-orange-50 p-1.5 text-orange-600">
                <FileText className="h-3.5 w-3.5" />
              </span>
              Documents expiring
            </CardTitle>
            <SeeAll href="/documents" />
          </CardHeader>
          <CardContent>
            {expiringDocs.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">Nothing expiring soon.</p>
            ) : (
              <div className="space-y-2">
                {expiringDocs.slice(0, 4).map((d) => (
                  <Link
                    key={d.id}
                    href={`/documents/${d.id}`}
                    className="flex items-center justify-between gap-2 rounded-lg px-1 py-1 hover:bg-muted/50"
                  >
                    <span className="min-w-0 flex-1 truncate text-xs text-navy-950">{d.title}</span>
                    <span className="shrink-0 text-[10px] text-orange-600">{d.when}</span>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-soft">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <span className="rounded-lg bg-yellow-50 p-1.5 text-yellow-600">
                <Receipt className="h-3.5 w-3.5" />
              </span>
              Recent money
            </CardTitle>
            <SeeAll href="/money" />
          </CardHeader>
          <CardContent>
            {recentTx.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">No transactions yet.</p>
            ) : (
              <div className="space-y-2">
                {recentTx.slice(0, 3).map((t) => (
                  <div key={t.id} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 flex-1 truncate text-xs text-navy-950">{t.title}</span>
                    <span
                      className={cn(
                        "shrink-0 text-xs font-medium",
                        t.kind === "in" ? "text-emerald-600" : "text-rose-600"
                      )}
                    >
                      {t.kind === "in" ? "+" : "-"}
                      {formatCurrency(t.amount, currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <UniversalAddDialog open={addOpen} onOpenChange={setAddOpen} initialKind={addKind} />
    </motion.div>
  );
}