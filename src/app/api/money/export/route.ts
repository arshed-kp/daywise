import { NextRequest, NextResponse } from "next/server";
import { endOfMonth, startOfMonth } from "date-fns";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";

function csvCell(value: string | number): string {
  const s = String(value);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function GET(request: NextRequest) {
  const user = await requireApiUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const month = request.nextUrl.searchParams.get("month");
  let monthStart = startOfMonth(new Date());
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    const [year, m] = month.split("-").map(Number);
    monthStart = startOfMonth(new Date(year, m - 1, 1));
  }
  const monthEnd = endOfMonth(monthStart);

  const [expenses, incomes] = await Promise.all([
    db.expense.findMany({
      where: { userId: user.id, date: { gte: monthStart, lte: monthEnd } },
      orderBy: { date: "asc" }
    }),
    db.income.findMany({
      where: { userId: user.id, date: { gte: monthStart, lte: monthEnd } },
      orderBy: { date: "asc" }
    })
  ]);

  const rows: string[] = ["Date,Type,Title,Category,Amount"];
  for (const e of expenses) {
    rows.push(
      [e.date.toISOString().slice(0, 10), "Expense", e.title, e.category, e.amount].map(csvCell).join(",")
    );
  }
  for (const i of incomes) {
    rows.push(
      [i.date.toISOString().slice(0, 10), "Income", i.title, i.category, i.amount].map(csvCell).join(",")
    );
  }

  const filename = `daywise-${monthStart.toISOString().slice(0, 7)}.csv`;
  return new NextResponse(rows.join("\n"), {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="${filename}"`
    }
  });
}