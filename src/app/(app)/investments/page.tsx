import type { Metadata } from "next";
import { Suspense, lazy } from "react";
import {
  BookOpen,
  Calculator,
  CircleDollarSign,
  Eye,
  LineChart,
  ShieldCheck,
  Target,
  TrendingDown,
  TrendingUp
} from "lucide-react";
import {
  createInvestmentAction,
  createWatchlistItemAction,
  deleteInvestmentAction,
  deleteWatchlistItemAction,
  updateInvestmentValueAction
} from "@/actions/investments";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { EmptyState } from "@/components/ui/empty-state";
import { FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import { Textarea } from "@/components/ui/textarea";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatCurrency, percent } from "@/lib/utils";

const InvestmentAllocation = lazy(() =>
  import("@/components/charts/investment-allocation").then((mod) => ({
    default: mod.InvestmentAllocation
  }))
);

const InvestmentCalculators = lazy(() =>
  import("@/components/investments/investment-calculators").then((mod) => ({
    default: mod.InvestmentCalculators
  }))
);

function InvestmentAllocationWrapper({
  data,
  currency
}: {
  data: { name: string; value: number }[];
  currency: string;
}) {
  return (
    <Suspense fallback={<div className="h-[230px] w-full animate-pulse bg-muted/30 rounded-xl" />}>
      <InvestmentAllocation data={data} currency={currency} />
    </Suspense>
  );
}

function InvestmentCalculatorsWrapper({ currency }: { currency: string }) {
  return (
    <Suspense fallback={<div className="h-[300px] w-full animate-pulse bg-muted/30 rounded-xl" />}>
      <InvestmentCalculators currency={currency} />
    </Suspense>
  );
}

export const metadata: Metadata = {
  title: "Investments"
};

const learningResources = [
  {
    icon: ShieldCheck,
    title: "Know the risk before the return",
    description:
      "Every investment trades certainty for potential growth. Start with an emergency fund and only invest money you will not need soon.",
    points: ["Define your time horizon", "Keep an emergency buffer", "Never invest borrowed money"]
  },
  {
    icon: LineChart,
    title: "Let compounding do the quiet work",
    description:
      "Time often matters more than timing. Small, consistent contributions can grow meaningfully over long periods.",
    points: ["Start early if you can", "Stay consistent", "Review once, not constantly"]
  },
  {
    icon: Target,
    title: "Diversify instead of guessing",
    description:
      "Spreading money across different assets reduces the impact of any single investment going wrong.",
    points: ["Avoid one-asset dependence", "Match risk to goals", "Rebalance thoughtfully"]
  },
  {
    icon: Calculator,
    title: "Understand SIP and lump sum",
    description:
      "A SIP spreads purchases over time, while a lump sum invests at once. Each has trade-offs in volatility and opportunity.",
    points: ["SIP can smooth entry", "Lump sum needs conviction", "Automate when possible"]
  }
];

export default async function InvestmentsPage() {
  const user = await requireUser();
  const [investments, watchlist] = await Promise.all([
    db.investment.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" }
    }),
    db.watchlistItem.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" }
    })
  ]);

  const totalInvested = investments.reduce((sum, item) => sum + item.investedAmount, 0);
  const currentValue = investments.reduce((sum, item) => sum + item.currentValue, 0);
  const gain = currentValue - totalInvested;
  const gainPercent = totalInvested > 0 ? (gain / totalInvested) * 100 : 0;

  const allocationMap = new Map<string, number>();
  for (const investment of investments) {
    allocationMap.set(
      investment.type,
      (allocationMap.get(investment.type) ?? 0) + investment.currentValue
    );
  }
  const allocationData = Array.from(allocationMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  return (
    <div className="page-shell">
      <PageHeader
        title="Investment centre"
        description="Learn the basics, keep a watchlist and track investments you enter yourself."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Invested"
          value={formatCurrency(totalInvested, user.currency)}
          hint="Total amount you entered"
          icon={CircleDollarSign}
          tone="navy"
        />
        <StatCard
          label="Current value"
          value={formatCurrency(currentValue, user.currency)}
          hint="Based on your latest manual values"
          icon={TrendingUp}
          tone="blue"
        />
        <StatCard
          label="Gain / loss"
          value={formatCurrency(gain, user.currency)}
          hint={`${gainPercent >= 0 ? "+" : ""}${gainPercent.toFixed(1)}% overall`}
          icon={gain >= 0 ? TrendingUp : TrendingDown}
          tone={gain >= 0 ? "green" : "rose"}
        />
        <StatCard
          label="Watchlist"
          value={String(watchlist.length)}
          hint="Ideas you are watching, not owning"
          icon={Eye}
          tone="amber"
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Allocation</CardTitle>
            <p className="text-xs text-muted-foreground">Current value by investment type.</p>
          </CardHeader>
          <CardContent>
            {allocationData.length === 0 ? (
              <EmptyState
                icon={CircleDollarSign}
                title="No investments yet"
                description="Add an investment manually to see your allocation."
              />
            ) : (
              <>
                <InvestmentAllocationWrapper data={allocationData} currency={user.currency} />
                <div className="mt-1 space-y-1.5">
                  {allocationData.map((item, index) => (
                    <div key={item.name} className="flex items-center gap-2 text-xs">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{
                          backgroundColor: [
                            "#1b3452",
                            "#32669d",
                            "#60a5fa",
                            "#93c5fd",
                            "#7dd3fc",
                            "#a5b4fc",
                            "#fbbf24"
                          ][index % 7]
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

        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Calculators</CardTitle>
            <p className="text-xs text-muted-foreground">
              Explore how time and contributions can change an outcome.
            </p>
          </CardHeader>
          <CardContent>
            <InvestmentCalculatorsWrapper currency={user.currency} />
          </CardContent>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-start justify-between space-y-0">
            <div>
              <CardTitle>My investments</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Values are manual. Update them whenever you review your portfolio.
              </p>
            </div>
            <FormDialog
              triggerLabel="Add"
              triggerIcon="plus"
              title="Add an investment"
              description="Record what you own and update the current value later."
              action={createInvestmentAction}
              submitLabel="Add investment"
            >
              <div className="space-y-2">
                <Label htmlFor="investment-name">Name</Label>
                <Input id="investment-name" name="name" placeholder="Index fund, gold, deposit..." required />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Select name="type" defaultValue="Mutual Fund">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["Mutual Fund", "Stocks", "Fixed Deposit", "Gold", "Real Estate", "PPF", "Other"].map(
                        (type) => (
                          <SelectItem key={type} value={type}>
                            {type}
                          </SelectItem>
                        )
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="investment-date">Purchase date</Label>
                  <Input id="investment-date" name="purchaseDate" type="date" />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="investment-invested">Invested amount</Label>
                  <Input id="investment-invested" name="investedAmount" type="number" min="0.01" step="0.01" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="investment-current">Current value</Label>
                  <Input id="investment-current" name="currentValue" type="number" min="0" step="0.01" required />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="investment-units">Units (optional)</Label>
                <Input id="investment-units" name="units" type="number" min="0" step="0.0001" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="investment-notes">Notes</Label>
                <Textarea id="investment-notes" name="notes" placeholder="Optional" className="min-h-[70px]" />
              </div>
            </FormDialog>
          </CardHeader>
          <CardContent>
            {investments.length === 0 ? (
              <EmptyState
                icon={CircleDollarSign}
                title="No investments recorded"
                description="Add an investment to track invested value and current value."
              />
            ) : (
              <div className="space-y-3">
                {investments.map((investment) => {
                  const itemGain = investment.currentValue - investment.investedAmount;
                  const itemPercent = percent(
                    Math.abs(itemGain),
                    investment.investedAmount
                  ) * (itemGain >= 0 ? 1 : -1);
                  return (
                    <div key={investment.id} className="rounded-xl border p-3">
                      <div className="flex items-start gap-3">
                        <div className="rounded-lg bg-blue-50 p-2 text-blue-700">
                          <LineChart className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-medium text-navy-950">
                              {investment.name}
                            </p>
                            <Badge variant="muted" className="px-1.5 py-0 text-[10px]">
                              {investment.type}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Invested {formatCurrency(investment.investedAmount, user.currency)} ·
                            Current {formatCurrency(investment.currentValue, user.currency)}
                          </p>
                          <p
                            className={
                              itemGain >= 0
                                ? "mt-1 text-xs font-medium text-emerald-600"
                                : "mt-1 text-xs font-medium text-rose-600"
                            }
                          >
                            {itemGain >= 0 ? "+" : ""}
                            {formatCurrency(itemGain, user.currency)} ({itemPercent.toFixed(1)}%)
                          </p>
                        </div>
                        <div className="flex items-center gap-0.5">
                          <FormDialog
                            triggerLabel="Update"
                            triggerVariant="ghost"
                            triggerSize="sm"
                            title={`Update ${investment.name}`}
                            description="Enter the latest value you want to record."
                            action={updateInvestmentValueAction}
                            submitLabel="Save value"
                          >
                            <input type="hidden" name="id" value={investment.id} />
                            <div className="space-y-2">
                              <Label htmlFor={`current-${investment.id}`}>Current value</Label>
                              <Input
                                id={`current-${investment.id}`}
                                name="currentValue"
                                type="number"
                                min="0"
                                step="0.01"
                                defaultValue={investment.currentValue}
                                required
                              />
                            </div>
                          </FormDialog>
                          <ConfirmDelete
                            action={deleteInvestmentAction}
                            id={investment.id}
                            title="Delete this investment?"
                            description="The investment record will be removed."
                          />
                        </div>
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
            <div>
              <CardTitle>Watchlist</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Keep ideas separate from money you have actually invested.
              </p>
            </div>
            <FormDialog
              triggerLabel="Add"
              triggerIcon="plus"
              title="Add to watchlist"
              action={createWatchlistItemAction}
              submitLabel="Add to watchlist"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="watch-symbol">Symbol</Label>
                  <Input id="watch-symbol" name="symbol" placeholder="NIFTY" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="watch-name">Name</Label>
                  <Input id="watch-name" name="name" placeholder="Nifty 50 index" required />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="watch-target">Target price (optional)</Label>
                <Input id="watch-target" name="targetPrice" type="number" min="0" step="0.01" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="watch-notes">Notes</Label>
                <Input id="watch-notes" name="notes" placeholder="Why are you watching this?" />
              </div>
            </FormDialog>
          </CardHeader>
          <CardContent>
            {watchlist.length === 0 ? (
              <EmptyState
                icon={Eye}
                title="Watchlist is empty"
                description="Add an idea you want to research before investing."
              />
            ) : (
              <div className="space-y-3">
                {watchlist.map((item) => (
                  <div key={item.id} className="flex items-start gap-3 rounded-xl border p-3">
                    <div className="rounded-lg bg-amber-50 p-2 text-amber-700">
                      <Eye className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-navy-950">{item.symbol}</p>
                        <span className="truncate text-xs text-muted-foreground">{item.name}</span>
                      </div>
                      {item.targetPrice ? (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Target {formatCurrency(item.targetPrice, user.currency)}
                        </p>
                      ) : null}
                      {item.notes ? (
                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                          {item.notes}
                        </p>
                      ) : null}
                    </div>
                    <ConfirmDelete
                      action={deleteWatchlistItemAction}
                      id={item.id}
                      title="Remove from watchlist?"
                      description="This idea will be removed from your watchlist."
                    />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-5">
        <div className="mb-4 flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-blue-600" />
          <h2 className="text-base font-semibold text-navy-950">Learning centre</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {learningResources.map((resource) => {
            const Icon = resource.icon;
            return (
              <Card key={resource.title}>
                <CardHeader className="pb-3">
                  <div className="mb-2 w-fit rounded-xl bg-blue-50 p-2.5 text-blue-700">
                    <Icon className="h-4 w-4" />
                  </div>
                  <CardTitle className="text-sm leading-snug">{resource.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {resource.description}
                  </p>
                  <ul className="mt-3 space-y-1.5">
                    {resource.points.map((point) => (
                      <li key={point} className="flex items-start gap-1.5 text-[11px] text-slate-600">
                        <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-blue-400" />
                        {point}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
