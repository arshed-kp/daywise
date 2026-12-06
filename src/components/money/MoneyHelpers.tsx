"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  BellRing,
  Download,
  Lightbulb,
  PiggyBank,
  Plus,
  Receipt,
  TrendingDown,
  TrendingUp
} from "lucide-react";
import { createReminderAction } from "@/actions/reminders";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatCurrency, cn } from "@/lib/utils";
import { toDateInputValue } from "@/lib/dates";

type Budget = { category: string; limit: number };
type Goal = { id: string; name: string; targetAmount: number; savedAmount: number; targetDate: Date | null };
type Bill = { id: string; title: string; remindAt: Date };
type CatTotal = { category: string; sum: number };

function monthsUntil(date: Date | null): number {
  if (!date) return 12;
  const now = new Date();
  const diff = (date.getFullYear() - now.getFullYear()) * 12 + (date.getMonth() - now.getMonth());
  return Math.max(1, diff);
}

export function MoneyHelpers({
  budgets,
  spentByCategory,
  goals,
  bills,
  totalIncome,
  totalExpense,
  categoryGroups,
  currency,
  monthKey
}: {
  budgets: Budget[];
  spentByCategory: Record<string, number>;
  goals: Goal[];
  bills: Bill[];
  totalIncome: number;
  totalExpense: number;
  categoryGroups: CatTotal[];
  currency: string;
  monthKey: string;
}) {
  const [billTitle, setBillTitle] = useState("");
  const [billDate, setBillDate] = useState(toDateInputValue(new Date()));
  const [billAmount, setBillAmount] = useState("");

  const sorted = [...categoryGroups].sort((a, b) => b.sum - a.sum);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  const saved = totalIncome - totalExpense;

  const suggestions: { id: string; text: string; tone: "warn" | "info" }[] = [];
  for (const b of budgets) {
    const spent = spentByCategory[b.category] ?? 0;
    const pct = b.limit > 0 ? (spent / b.limit) * 100 : 0;
    if (pct >= 100) {
      suggestions.push({ id: `b-${b.category}`, text: `You used ${Math.round(pct)}% of your ${b.category} budget.`, tone: "warn" });
    } else if (pct >= 80) {
      suggestions.push({ id: `b-${b.category}`, text: `You used ${Math.round(pct)}% of your ${b.category} budget.`, tone: "warn" });
    }
  }
  const now = new Date();
  for (const bill of bills) {
    const days = Math.ceil((new Date(bill.remindAt).getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
    if (days >= 0 && days <= 3) {
      suggestions.push({ id: `bill-${bill.id}`, text: `${bill.title} due in ${days} day${days === 1 ? "" : "s"}.`, tone: "info" });
    }
  }

  const addBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!billTitle.trim()) {
      toast.error("Please enter a name.");
      return;
    }
    if (!billDate) {
      toast.error("Please choose a date.");
      return;
    }
    const formData = new FormData();
    formData.set("title", billTitle.trim());
    formData.set("remindAt", billDate);
    formData.set("repeat", "monthly");
    formData.set("type", "bill");
    formData.set("remindBefore", "1-day");
    if (billAmount.trim()) formData.set("notes", `Amount: ${billAmount}`);
    const result = await createReminderAction(formData);
    if (!result.ok) {
      toast.error(result.message ?? "Could not add bill.");
      return;
    }
    toast.success("Bill added. It repeats every month.");
    setBillTitle("");
    setBillAmount("");
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PiggyBank className="h-4 w-4 text-yellow-600" />
            Your limits
          </CardTitle>
          <p className="text-xs text-muted-foreground">Set a limit and watch the bar.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {budgets.length === 0 ? (
            <p className="py-3 text-center text-xs text-muted-foreground">
              No limits yet. Add one in the classic Budgets tab.
            </p>
          ) : (
            budgets.map((b) => {
              const spent = spentByCategory[b.category] ?? 0;
              const pct = b.limit > 0 ? Math.min(100, Math.round((spent / b.limit) * 100)) : 0;
              const tone = pct >= 100 ? "bg-rose-500" : pct >= 80 ? "bg-amber-400" : "bg-yellow-400";
              return (
                <div key={b.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{b.category}</span>
                    <span className={cn("text-muted-foreground", pct >= 100 && "font-medium text-rose-600")}>
                      {formatCurrency(spent, currency)} / {formatCurrency(b.limit, currency)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div className={cn("h-full rounded-full", tone)} style={{ width: `${pct}%` }} />
                  </div>
                  {pct >= 100 ? (
                    <p className="flex items-center gap-1 text-[10px] font-medium text-rose-600">
                      <AlertTriangle className="h-3 w-3" /> Over the limit
                    </p>
                  ) : pct >= 80 ? (
                    <p className="flex items-center gap-1 text-[10px] font-medium text-amber-600">
                      <AlertTriangle className="h-3 w-3" /> Almost there
                    </p>
                  ) : null}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-yellow-600" />
              Monthly bills
            </CardTitle>
            <p className="text-xs text-muted-foreground">Add once, repeats every month.</p>
          </CardHeader>
          <CardContent className="space-y-3">
            <form onSubmit={addBill} className="space-y-2">
              <Input value={billTitle} onChange={(e) => setBillTitle(e.target.value)} placeholder="Rent, EMI, Netflix" className="h-9" />
              <div className="flex gap-2">
                <Input type="date" value={billDate} onChange={(e) => setBillDate(e.target.value)} className="h-9" />
                <Input value={billAmount} onChange={(e) => setBillAmount(e.target.value)} placeholder="Amount" className="h-9" />
              </div>
              <Button type="submit" size="sm" className="w-full">
                <Plus className="mr-1 h-4 w-4" />
                Add bill
              </Button>
            </form>
            <div className="space-y-1">
              {bills.length === 0 ? (
                <p className="py-2 text-center text-xs text-muted-foreground">No bills yet.</p>
              ) : (
                bills.map((bill) => (
                  <div key={bill.id} className="flex items-center gap-2 rounded-lg bg-muted/40 px-2.5 py-1.5">
                    <BellRing className="h-3.5 w-3.5 text-yellow-600" />
                    <span className="min-w-0 flex-1 truncate text-xs">{bill.title}</span>
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(bill.remindAt).toLocaleDateString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PiggyBank className="h-4 w-4 text-yellow-600" />
              Savings goals
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {goals.length === 0 ? (
              <p className="py-3 text-center text-xs text-muted-foreground">No goals yet.</p>
            ) : (
              goals.map((g) => {
                const remaining = Math.max(0, g.targetAmount - g.savedAmount);
                const months = monthsUntil(g.targetDate);
                const perMonth = Math.ceil(remaining / months);
                return (
                  <div key={g.id} className="rounded-lg bg-muted/40 px-2.5 py-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-navy-950">{g.name}</span>
                      <span className="text-[10px] text-muted-foreground">
                        {formatCurrency(g.savedAmount, currency)} / {formatCurrency(g.targetAmount, currency)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      Save {formatCurrency(perMonth, currency)} per month to reach this by{" "}
                      {g.targetDate ? g.targetDate.toLocaleDateString() : "your target date"}.
                    </p>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-yellow-600" />
            Suggestions
          </CardTitle>
          <p className="text-xs text-muted-foreground">Just ideas. Nothing changes until you act.</p>
        </CardHeader>
        <CardContent className="space-y-2">
          {suggestions.length === 0 ? (
            <p className="py-3 text-center text-xs text-muted-foreground">You are all caught up.</p>
          ) : (
            suggestions.map((s) => (
              <div
                key={s.id}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs",
                  s.tone === "warn" ? "bg-amber-50 text-amber-800" : "bg-blue-50 text-blue-700"
                )}
              >
                {s.tone === "warn" ? <AlertTriangle className="h-3.5 w-3.5" /> : <BellRing className="h-3.5 w-3.5" />}
                {s.text}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Month summary</CardTitle>
          <p className="text-xs text-muted-foreground">A quick wrap-up.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-emerald-50 p-3">
              <p className="text-[11px] font-medium text-emerald-600">Income</p>
              <p className="mt-1 text-base font-semibold text-navy-950">{formatCurrency(totalIncome, currency)}</p>
            </div>
            <div className="rounded-xl bg-rose-50 p-3">
              <p className="text-[11px] font-medium text-rose-600">Spent</p>
              <p className="mt-1 text-base font-semibold text-navy-950">{formatCurrency(totalExpense, currency)}</p>
            </div>
            <div className="rounded-xl bg-blue-50 p-3">
              <p className="text-[11px] font-medium text-blue-600">Saved</p>
              <p className="mt-1 text-base font-semibold text-navy-950">{formatCurrency(Math.max(0, saved), currency)}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 text-[11px]">
            {best ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700">
                <TrendingUp className="h-3 w-3" /> Best: {best.category}
              </span>
            ) : null}
            {worst && worst.category !== best?.category ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-rose-700">
                <TrendingDown className="h-3 w-3" /> Worst: {worst.category}
              </span>
            ) : null}
          </div>
          <a
            href={`/api/money/export?month=${monthKey}`}
            className="inline-flex items-center gap-2 rounded-xl border bg-card px-3 py-2 text-xs font-medium transition-colors hover:bg-muted"
          >
            <Download className="h-3.5 w-3.5" />
            Export month to CSV
          </a>
        </CardContent>
      </Card>
    </div>
  );
}