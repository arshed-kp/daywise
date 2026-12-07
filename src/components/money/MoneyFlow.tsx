import { endOfMonth, format } from "date-fns";
import { ArrowDownLeft, ArrowUpRight, Lightbulb, Wallet } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import { cn } from "@/lib/utils";

type CategoryTotal = { category: string; sum: number };

export function MoneyFlow({
  totalIncome,
  totalExpense,
  lastMonthExpense,
  categoryGroups,
  currency
}: {
  totalIncome: number;
  totalExpense: number;
  lastMonthExpense: number;
  categoryGroups: CategoryTotal[];
  currency: string;
}) {
  const net = totalIncome - totalExpense;
  const overspent = net < 0;
  const now = new Date();
  const daysInMonth = endOfMonth(now).getDate();
  const daysLeft = Math.max(1, daysInMonth - now.getDate() + 1);
  const safePerDay = Math.max(0, net) / daysLeft;

  const sorted = [...categoryGroups].sort((a, b) => b.sum - a.sum);
  const totalCat = sorted.reduce((s, c) => s + c.sum, 0) || 1;
  const biggest = sorted[0];
  const biggestPct = biggest ? Math.round((biggest.sum / totalCat) * 100) : 0;

  let compareText = "";
  let compareTone: "up" | "down" | "same" = "same";
  if (lastMonthExpense > 0) {
    const diff = totalExpense - lastMonthExpense;
    const pct = Math.round((diff / lastMonthExpense) * 100);
    if (pct > 0) {
      compareText = `Spending is up ${pct}%`;
      compareTone = "up";
    } else if (pct < 0) {
      compareText = `Spending is down ${Math.abs(pct)}%`;
      compareTone = "down";
    } else {
      compareText = "Spending is about the same";
    }
  }

  return (
    <div className="space-y-5">
      <Card className={cn("border", overspent ? "border-rose-200 bg-rose-50/50" : "border-emerald-200 bg-emerald-50/50")}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-yellow-600" />
            Your money this month
          </CardTitle>
          <p className="text-xs text-muted-foreground">{format(now, "MMMM yyyy")}</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-card p-3">
              <p className="flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                <ArrowDownLeft className="h-3.5 w-3.5" />
                Money in
              </p>
              <p className="mt-1 text-lg font-semibold text-navy-950">{formatCurrency(totalIncome, currency)}</p>
            </div>
            <div className="rounded-xl bg-card p-3">
              <p className="flex items-center gap-1 text-[11px] font-medium text-rose-600">
                <ArrowUpRight className="h-3.5 w-3.5" />
                Spent
              </p>
              <p className="mt-1 text-lg font-semibold text-navy-950">{formatCurrency(totalExpense, currency)}</p>
            </div>
            <div className={cn("rounded-xl p-3", overspent ? "bg-rose-100" : "bg-emerald-100")}>
              <p className="text-[11px] font-medium text-slate-600">Left</p>
              <p className={cn("mt-1 text-lg font-semibold", overspent ? "text-rose-700" : "text-emerald-700")}>
                {formatCurrency(Math.abs(net), currency)}
              </p>
            </div>
          </div>
          <p className={cn("text-sm font-medium", overspent ? "text-rose-600" : "text-emerald-600")}>
            {overspent
              ? `You earned ${formatCurrency(totalIncome, currency)} and spent ${formatCurrency(totalExpense, currency)}. You are ${formatCurrency(Math.abs(net), currency)} over.`
              : `You earned ${formatCurrency(totalIncome, currency)} and spent ${formatCurrency(totalExpense, currency)}. You have ${formatCurrency(net, currency)} left.`}
          </p>
          {compareText ? (
            <p
              className={cn(
                "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
                compareTone === "up"
                  ? "bg-rose-100 text-rose-700"
                  : compareTone === "down"
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-muted text-muted-foreground"
              )}
            >
              {compareText} vs last month
            </p>
          ) : null}
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Where your money went</CardTitle>
            <p className="text-xs text-muted-foreground">Biggest costs first.</p>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {sorted.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">No spending yet this month.</p>
            ) : (
              sorted.map((c) => {
                const pct = Math.round((c.sum / totalCat) * 100);
                return (
                  <div key={c.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{c.category}</span>
                      <span className="text-muted-foreground">
                        {formatCurrency(c.sum, currency)} · {pct}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-yellow-400" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            )}
            {biggest ? (
              <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-yellow-50 p-2 text-[11px] text-yellow-800">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {biggest.category} is your biggest cost ({biggestPct}%).
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Safe to spend</CardTitle>
            <p className="text-xs text-muted-foreground">What is left, spread over the days remaining.</p>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-navy-950">
              About {formatCurrency(Math.round(safePerDay), currency)} per day
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {overspent
                ? "You are over budget this month. Try to pause extra spending."
                : `${daysLeft} day${daysLeft === 1 ? "" : "s"} left in ${format(now, "MMMM")}.`}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}