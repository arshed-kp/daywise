"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Car,
  Home,
  Heart,
  Plus,
  Receipt,
  ShoppingBag,
  Utensils,
  Wallet
} from "lucide-react";
import {
  createExpenseAction,
  createIncomeAction,
  deleteExpenseAction,
  deleteIncomeAction,
  getRecentMoneyAction,
  updateExpenseAction,
  updateIncomeAction
} from "@/actions/money";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { formatCurrency, cn } from "@/lib/utils";
import { toDateInputValue } from "@/lib/dates";

const LAST_KEY = "daywise_money_last";

const expenseCategories: { key: string; label: string; icon: typeof Utensils }[] = [
  { key: "Food", label: "Food", icon: Utensils },
  { key: "Transport", label: "Transport", icon: Car },
  { key: "Bills", label: "Bills", icon: Receipt },
  { key: "Shopping", label: "Shopping", icon: ShoppingBag },
  { key: "Health", label: "Health", icon: Heart },
  { key: "Home", label: "Home", icon: Home },
  { key: "Other", label: "Other", icon: Wallet }
];

const incomeCategories: { key: string; label: string; icon: typeof Utensils }[] = [
  { key: "Salary", label: "Salary", icon: Banknote },
  { key: "Other", label: "Other", icon: Wallet }
];

type TxRow = {
  id: string;
  kind: "expense" | "income";
  title: string;
  amount: number;
  category: string;
  date: string;
  accountId?: string | null;
};

function parseQuick(raw: string): { title: string; amount: number } | null {
  const m = raw.trim().match(/^(.+?)\s+(\d+(?:\.\d{1,2})?)$/);
  if (!m) return null;
  const amount = Number(m[2]);
  if (!amount || amount <= 0) return null;
  return { title: m[1].trim(), amount };
}

export function QuickAddMoney({
  accounts,
  currency,
  recent
}: {
  accounts: { id: string; name: string }[];
  currency: string;
  recent: TxRow[];
}) {
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Food");
  const [accountId, setAccountId] = useState("none");
  const [quick, setQuick] = useState("");
  const [rows, setRows] = useState(recent);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);

  const cats = kind === "expense" ? expenseCategories : incomeCategories;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LAST_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.category) setCategory(parsed.category);
        if (parsed.amount) setAmount(String(parsed.amount));
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (kind === "income" && !incomeCategories.some((c) => c.key === category)) {
      setCategory("Salary");
    }
    if (kind === "expense" && !expenseCategories.some((c) => c.key === category)) {
      setCategory("Food");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  const handleQuickFill = () => {
    const parsed = parseQuick(quick);
    if (!parsed) {
      toast.error("Try “Tea 40” or “Salary 25000”.");
      return;
    }
    setTitle(parsed.title);
    setAmount(String(parsed.amount));
    if (kind === "income" && parsed.title.toLowerCase().includes("salary")) {
      setCategory("Salary");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    if (!title.trim() || !value || value <= 0) {
      toast.error("Please write a title and amount.");
      return;
    }
    const formData = new FormData();
    formData.set("title", title.trim());
    formData.set("amount", String(value));
    formData.set("category", category);
    formData.set("date", toDateInputValue(new Date()));
    if (accountId !== "none") formData.set("accountId", accountId);

    const action = kind === "expense" ? createExpenseAction : createIncomeAction;
    const result = await action(formData);
    if (!result.ok) {
      toast.error(result.message ?? "Could not add.");
      return;
    }

    try {
      localStorage.setItem(LAST_KEY, JSON.stringify({ category, amount: value }));
    } catch {
      // ignore
    }

    const label = cats.find((c) => c.key === category)?.label ?? category;
    const createdTitle = title.trim();
    const createdAmount = value;
    const createdKind = kind;
    toast.success(`Added ${formatCurrency(value, currency)} to ${label}.`, {
      action: {
        label: "Undo",
        onClick: async () => {
          const fresh = await getRecentMoneyAction();
          const match = (fresh as TxRow[]).find(
            (r) => r.title === createdTitle && r.amount === createdAmount && r.kind === createdKind
          );
          if (match) {
            const del = new FormData();
            del.set("id", match.id);
            await (createdKind === "expense" ? deleteExpenseAction : deleteIncomeAction)(del);
          }
          setRows(await getRecentMoneyAction() as TxRow[]);
        }
      }
    });

    setTitle("");
    setAmount("");
    setQuick("");
    setRows(await getRecentMoneyAction() as TxRow[]);
  };

  const changeCategory = async (row: TxRow, newCat: string) => {
    const formData = new FormData();
    formData.set("id", row.id);
    formData.set("title", row.title);
    formData.set("amount", String(row.amount));
    formData.set("category", newCat);
    formData.set("date", row.date);
    if (row.accountId) formData.set("accountId", row.accountId);
    const action = row.kind === "expense" ? updateExpenseAction : updateIncomeAction;
    await action(formData);
    setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, category: newCat } : r)));
    setEditingCatId(null);
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-yellow-600" />
            Add money
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setKind("expense")}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-sm font-medium",
                kind === "expense" ? "border-rose-400 bg-rose-50 text-rose-700" : "border-slate-200 text-slate-600"
              )}
            >
              <ArrowUpRight className="h-4 w-4" />
              Expense
            </button>
            <button
              type="button"
              onClick={() => setKind("income")}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-sm font-medium",
                kind === "income" ? "border-emerald-400 bg-emerald-50 text-emerald-700" : "border-slate-200 text-slate-600"
              )}
            >
              <ArrowDownLeft className="h-4 w-4" />
              Income
            </button>
          </div>

          <div className="flex gap-2">
            <Input
              value={quick}
              onChange={(e) => setQuick(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleQuickFill();
                }
              }}
              placeholder={kind === "expense" ? "Tea 40" : "Salary 25000"}
              className="h-9"
            />
            <Button type="button" variant="outline" size="sm" className="h-9 shrink-0" onClick={handleQuickFill}>
              Fill
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>What is it?</Label>
              <div className="flex flex-wrap gap-1.5">
                {cats.map((c) => {
                  const Icon = c.icon;
                  const active = category === c.key;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setCategory(c.key)}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                        active
                          ? "border-yellow-400 bg-yellow-100 text-yellow-800"
                          : "border-slate-200 text-slate-600 hover:bg-muted"
                      )}
                    >
                      <Icon className="h-3 w-3" />
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="qa-title">Title</Label>
                <Input id="qa-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Tea" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="qa-amount">Amount</Label>
                <Input
                  id="qa-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="40"
                  required
                />
              </div>
            </div>

            {accounts.length > 0 ? (
              <div className="space-y-2">
                <Label>Account</Label>
                <Select value={accountId} onValueChange={setAccountId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No account</SelectItem>
                    {accounts.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            <Button type="submit" className="w-full">
              Add {kind === "expense" ? "expense" : "income"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent</CardTitle>
          <p className="text-xs text-muted-foreground">Tap a row to change its category.</p>
        </CardHeader>
        <CardContent className="space-y-1">
          {rows.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">No transactions yet.</p>
          ) : (
            rows.slice(0, 12).map((row) => (
              <div key={row.id} className="rounded-lg px-1 py-1.5">
                <button
                  type="button"
                  onClick={() => setEditingCatId(editingCatId === row.id ? null : row.id)}
                  className="flex w-full items-center gap-2 text-left"
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-full",
                      row.kind === "income" ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                    )}
                  >
                    {row.kind === "income" ? <ArrowDownLeft className="h-3.5 w-3.5" /> : <ArrowUpRight className="h-3.5 w-3.5" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-navy-950">{row.title}</span>
                    <span className="text-[10px] text-muted-foreground">{row.category}</span>
                  </span>
                  <span
                    className={cn(
                      "text-sm font-semibold",
                      row.kind === "income" ? "text-emerald-600" : "text-rose-600"
                    )}
                  >
                    {row.kind === "income" ? "+" : "-"}
                    {formatCurrency(row.amount, currency)}
                  </span>
                </button>
                {editingCatId === row.id ? (
                  <div className="mt-1.5 flex flex-wrap gap-1.5 pl-9">
                    {(row.kind === "expense" ? expenseCategories : incomeCategories).map((c) => (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() => changeCategory(row, c.key)}
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-[10px] font-medium",
                          row.category === c.key
                            ? "border-yellow-400 bg-yellow-100 text-yellow-800"
                            : "border-slate-200 text-slate-600 hover:bg-muted"
                        )}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}