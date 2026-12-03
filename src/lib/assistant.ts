import {
  addDays,
  endOfDay,
  format,
  startOfDay,
  startOfMonth
} from "date-fns";
import { db } from "@/lib/db";
import { formatCurrency, percent } from "@/lib/utils";

type AssistantUser = {
  id: string;
  name: string;
  currency: string;
};

export type AssistantAnswer = {
  answer: string;
  source: "rules" | "local-ai";
};

const SEARCH_STOPWORDS = new Set([
  "about",
  "and",
  "are",
  "can",
  "could",
  "did",
  "does",
  "for",
  "from",
  "give",
  "have",
  "how",
  "into",
  "its",
  "me",
  "my",
  "of",
  "on",
  "please",
  "show",
  "tell",
  "that",
  "the",
  "this",
  "to",
  "was",
  "what",
  "when",
  "where",
  "which",
  "who",
  "why",
  "with",
  "would",
  "you"
]);

function searchTokens(query: string) {
  return Array.from(
    new Set(
      query
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((token) => token.length >= 3 && !SEARCH_STOPWORDS.has(token))
    )
  ).slice(0, 5);
}

async function loadAssistantData(user: AssistantUser, query: string) {
  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);
  const weekEnd = endOfDay(addDays(now, 7));
  const expiryEnd = endOfDay(addDays(now, 60));
  const monthStart = startOfMonth(now);
  const month = format(now, "yyyy-MM");
  const tokens = searchTokens(query);

  const [
    openTaskCount,
    dueTasks,
    overdueTasks,
    reminders,
    overdueReminders,
    events,
    expiringDocuments,
    documentCount,
    monthExpenses,
    monthIncomes,
    spendingByCategory,
    budgets,
    goals,
    investments,
    watchlistCount,
    skills,
    recentNotes,
    matchingNotes,
    matchingDocuments
  ] = await Promise.all([
    db.task.count({ where: { userId: user.id, completed: false } }),
    db.task.findMany({
      where: {
        userId: user.id,
        completed: false,
        dueDate: { lte: todayEnd }
      },
      orderBy: [{ dueDate: "asc" }, { priority: "desc" }],
      take: 8
    }),
    db.task.findMany({
      where: {
        userId: user.id,
        completed: false,
        dueDate: { lt: todayStart }
      },
      orderBy: { dueDate: "asc" },
      take: 8
    }),
    db.reminder.findMany({
      where: {
        userId: user.id,
        completed: false,
        remindAt: { lte: weekEnd }
      },
      orderBy: { remindAt: "asc" },
      take: 8
    }),
    db.reminder.findMany({
      where: {
        userId: user.id,
        completed: false,
        remindAt: { lt: now }
      },
      orderBy: { remindAt: "asc" },
      take: 8
    }),
    db.event.findMany({
      where: { userId: user.id, start: { gte: now, lte: weekEnd } },
      orderBy: { start: "asc" },
      take: 8
    }),
    db.document.findMany({
      where: {
        userId: user.id,
        expiryDate: { not: null, lte: expiryEnd }
      },
      orderBy: { expiryDate: "asc" },
      take: 12
    }),
    db.document.count({ where: { userId: user.id } }),
    db.expense.aggregate({
      where: { userId: user.id, date: { gte: monthStart, lte: todayEnd } },
      _sum: { amount: true }
    }),
    db.income.aggregate({
      where: { userId: user.id, date: { gte: monthStart, lte: todayEnd } },
      _sum: { amount: true }
    }),
    db.expense.groupBy({
      by: ["category"],
      where: { userId: user.id, date: { gte: monthStart, lte: todayEnd } },
      _sum: { amount: true }
    }),
    db.budget.findMany({ where: { userId: user.id, month } }),
    db.savingsGoal.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 8
    }),
    db.investment.findMany({ where: { userId: user.id } }),
    db.watchlistItem.count({ where: { userId: user.id } }),
    db.growSkill.findMany({
      where: { userId: user.id, active: true },
      orderBy: { createdAt: "desc" },
      take: 8
    }),
    db.note.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      take: 6,
      select: { title: true, content: true }
    }),
    tokens.length > 0
      ? db.note.findMany({
          where: {
            userId: user.id,
            OR: tokens.flatMap((token) => [
              { title: { contains: token } },
              { content: { contains: token } }
            ])
          },
          orderBy: { updatedAt: "desc" },
          take: 5
        })
      : Promise.resolve([]),
    tokens.length > 0
      ? db.document.findMany({
          where: {
            userId: user.id,
            OR: tokens.flatMap((token) => [
              { title: { contains: token } },
              { tags: { contains: token } },
              { textContent: { contains: token } }
            ])
          },
          orderBy: { updatedAt: "desc" },
          take: 5
        })
      : Promise.resolve([])
  ]);

  return {
    now,
    openTaskCount,
    dueTasks,
    overdueTasks,
    reminders,
    overdueReminders,
    events,
    expiringDocuments,
    documentCount,
    monthExpenses: monthExpenses._sum.amount ?? 0,
    monthIncomes: monthIncomes._sum.amount ?? 0,
    spendingByCategory,
    budgets,
    goals,
    investments,
    watchlistCount,
    skills,
    recentNotes,
    matchingNotes,
    matchingDocuments
  };
}

type AssistantData = Awaited<ReturnType<typeof loadAssistantData>>;

function contextForModel(data: AssistantData, user: AssistantUser) {
  const money = formatCurrency(data.monthIncomes, user.currency);
  const spent = formatCurrency(data.monthExpenses, user.currency);
  const topSpend = data.spendingByCategory
    .map((item) => `${item.category}: ${formatCurrency(item._sum.amount ?? 0, user.currency)}`)
    .sort()
    .slice(0, 5);
  const totalInvested = data.investments.reduce((sum, item) => sum + item.investedAmount, 0);
  const totalCurrent = data.investments.reduce((sum, item) => sum + item.currentValue, 0);

  const lines = [
    `Current date: ${format(data.now, "EEEE, d MMMM yyyy")}`,
    `Currency: ${user.currency}`,
    `Open tasks: ${data.openTaskCount}`,
    `Tasks due today or overdue: ${
      data.dueTasks.length > 0
        ? data.dueTasks
            .map(
              (task) =>
                `${task.title} (${task.priority} priority, due ${
                  task.dueDate ? format(task.dueDate, "d MMM yyyy") : "no date"
                }, ${task.completed ? "done" : "open"})`
            )
            .join("; ")
        : "none"
    }`,
    `Overdue tasks: ${
      data.overdueTasks.length > 0
        ? data.overdueTasks.map((task) => task.title).join("; ")
        : "none"
    }`,
    `Reminders next 7 days: ${
      data.reminders.length > 0
        ? data.reminders
            .map((reminder) => `${reminder.title} at ${format(reminder.remindAt, "d MMM, h:mm a")}`)
            .join("; ")
        : "none"
    }`,
    `Overdue reminders: ${
      data.overdueReminders.length > 0
        ? data.overdueReminders.map((reminder) => reminder.title).join("; ")
        : "none"
    }`,
    `Events next 7 days: ${
      data.events.length > 0
        ? data.events
            .map((event) => `${event.title} at ${format(event.start, "d MMM, h:mm a")}`)
            .join("; ")
        : "none"
    }`,
    `Documents: ${data.documentCount} total. Expiring within 60 days: ${
      data.expiringDocuments.length > 0
        ? data.expiringDocuments
            .map(
              (document) =>
                `${document.title} (${document.category}, expires ${format(
                  document.expiryDate!,
                  "d MMM yyyy"
                )})`
            )
            .join("; ")
        : "none"
    }`,
    `This month income: ${money}. This month expenses: ${spent}. Cashflow: ${formatCurrency(
      data.monthIncomes - data.monthExpenses,
      user.currency
    )}.`,
    `Top spending categories: ${topSpend.length > 0 ? topSpend.join("; ") : "none"}`,
    `Budgets this month: ${
      data.budgets.length > 0
        ? data.budgets
            .map((budget) => `${budget.category}: ${formatCurrency(budget.amount, user.currency)}`)
            .join("; ")
        : "none"
    }`,
    `Savings goals: ${
      data.goals.length > 0
        ? data.goals
            .map(
              (goal) =>
                `${goal.name}: ${formatCurrency(goal.currentAmount, user.currency)} of ${formatCurrency(
                  goal.targetAmount,
                  user.currency
                )}`
            )
            .join("; ")
        : "none"
    }`,
    `Investments: ${data.investments.length} records, invested ${formatCurrency(
      totalInvested,
      user.currency
    )}, current value ${formatCurrency(totalCurrent, user.currency)}. Watchlist: ${
      data.watchlistCount
    } items.`,
    `GROW skills: ${
      data.skills.length > 0
        ? data.skills.map((skill) => `${skill.title} (${skill.dailyMinutes} min/day)`).join("; ")
        : "none"
    }`,
    `Recent note titles: ${
      data.recentNotes.length > 0 ? data.recentNotes.map((note) => note.title).join("; ") : "none"
    }`,
    `Matching notes for the question: ${
      data.matchingNotes.length > 0
        ? data.matchingNotes
            .map((note) => `${note.title}: ${note.content.slice(0, 250)}`)
            .join(" | ")
        : "none"
    }`,
    `Matching documents for the question: ${
      data.matchingDocuments.length > 0
        ? data.matchingDocuments
            .map(
              (document) =>
                `${document.title} (${document.category})${
                  document.textContent ? `: ${document.textContent.slice(0, 250)}` : ""
                }`
            )
            .join(" | ")
        : "none"
    }`
  ];

  return lines.join("\n").slice(0, 16_000);
}

function bullets(items: string[], empty: string) {
  return items.length > 0 ? items.map((item) => `• ${item}`).join("\n") : empty;
}

function ruleBasedAnswer(query: string, data: AssistantData, user: AssistantUser) {
  const normalized = query.toLowerCase();
  const currency = user.currency;
  const has = (pattern: RegExp) => pattern.test(normalized);
  const cashflow = data.monthIncomes - data.monthExpenses;
  const spentMap = new Map(
    data.spendingByCategory.map((item) => [item.category, item._sum.amount ?? 0])
  );
  const totalInvested = data.investments.reduce((sum, item) => sum + item.investedAmount, 0);
  const totalCurrent = data.investments.reduce((sum, item) => sum + item.currentValue, 0);
  const investmentGain = totalCurrent - totalInvested;

  if (has(/invest|portfolio|sip|stocks?|mutual fund|watchlist|market/)) {
    const allocation = new Map<string, number>();
    for (const investment of data.investments) {
      allocation.set(
        investment.type,
        (allocation.get(investment.type) ?? 0) + investment.currentValue
      );
    }
    const allocationLines = Array.from(allocation.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([type, value]) => `${type}: ${formatCurrency(value, currency)}`);

    return [
      `Your recorded investments are worth ${formatCurrency(
        totalCurrent,
        currency
      )} against ${formatCurrency(totalInvested, currency)} invested, a ${
        investmentGain >= 0 ? "gain" : "loss"
      } of ${formatCurrency(Math.abs(investmentGain), currency)}.`,
      "",
      bullets(
        allocationLines,
        "You have not recorded any investments yet."
      ),
      "",
      `${data.watchlistCount} item${data.watchlistCount === 1 ? "" : "s"} are on your watchlist. These values are manual, not live market prices.`,
      "Next step: open Investments to update current values or use the SIP calculator before making a decision."
    ].join("\n");
  }

  if (has(/goal|saving for|savings goal|target/)) {
    const goalLines = data.goals.map((goal) => {
      const progress = percent(goal.currentAmount, goal.targetAmount);
      return `${goal.name}: ${Math.round(progress)}% complete (${formatCurrency(
        goal.currentAmount,
        currency
      )} of ${formatCurrency(goal.targetAmount, currency)})`;
    });
    return [
      data.goals.length > 0
        ? `You have ${data.goals.length} savings goal${data.goals.length === 1 ? "" : "s"}.`
        : "You have no savings goals yet.",
      "",
      bullets(goalLines, "Create a goal to make progress visible."),
      "",
      "Next step: open Money and contribute an amount you can comfortably set aside."
    ].join("\n");
  }

  if (has(/money|spend|spent|expense|budget|income|salary|finance|cashflow|afford|cost/)) {
    const topSpend = data.spendingByCategory
      .map((item) => ({ category: item.category, amount: item._sum.amount ?? 0 }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 4)
      .map((item) => `${item.category}: ${formatCurrency(item.amount, currency)}`);

    const budgetLines = data.budgets.map((budget) => {
      const spent = spentMap.get(budget.category) ?? 0;
      const used = percent(spent, budget.amount);
      return `${budget.category}: ${formatCurrency(spent, currency)} of ${formatCurrency(
        budget.amount,
        currency
      )} used (${Math.round(used)}%)${spent > budget.amount ? " — over budget" : ""}`;
    });

    const overBudgets = data.budgets.filter(
      (budget) => (spentMap.get(budget.category) ?? 0) > budget.amount
    );

    return [
      `This month you recorded ${formatCurrency(
        data.monthIncomes,
        currency
      )} income and ${formatCurrency(data.monthExpenses, currency)} in expenses. Cashflow is ${
        cashflow >= 0 ? "positive" : "negative"
      } at ${formatCurrency(cashflow, currency)}.`,
      "",
      "Top spending categories:",
      bullets(topSpend, "No expenses recorded this month."),
      "",
      budgetLines.length > 0 ? "Budget status:" : "No budgets are set for this month.",
      bullets(budgetLines, ""),
      "",
      overBudgets.length > 0
        ? `Priority: ${overBudgets.map((budget) => budget.category).join(", ")} ${
            overBudgets.length === 1 ? "is" : "are"
          } over budget. Review those categories first.`
        : "Next step: record any missing expenses and review the categories that matter most."
    ]
      .filter((line) => line !== "")
      .join("\n");
  }

  if (has(/document|expire|expiry|renew|passport|licen[cs]e|insurance|policy|certificate|bill/)) {
    const expiring = data.expiringDocuments.map((document) => {
      const days = Math.ceil(
        (startOfDay(document.expiryDate!).getTime() - startOfDay(data.now).getTime()) /
          86_400_000
      );
      return `${document.title} (${document.category}) — ${
        days < 0 ? `expired ${Math.abs(days)} days ago` : `expires in ${days} days`
      }`;
    });
    return [
      data.documentCount > 0
        ? `You have ${data.documentCount} document${data.documentCount === 1 ? "" : "s"} saved.`
        : "You have no documents saved yet.",
      "",
      expiring.length > 0 ? "Expiring within 60 days:" : "Nothing is expiring in the next 60 days.",
      bullets(expiring, ""),
      "",
      "Next step: open the document to update its expiry date after renewal, or review the Inbox for suggested reminders."
    ]
      .filter((line) => line !== "")
      .join("\n");
  }

  if (has(/remind|bill|due|overdue|upcoming|deadline/)) {
    const upcoming = data.reminders.map(
      (reminder) => `${reminder.title} — ${format(reminder.remindAt, "d MMM, h:mm a")}`
    );
    const overdue = data.overdueReminders.map((reminder) => reminder.title);
    return [
      overdue.length > 0
        ? `${overdue.length} reminder${overdue.length === 1 ? " is" : "s are"} overdue.`
        : "No reminders are overdue.",
      "",
      upcoming.length > 0 ? "Coming up in the next 7 days:" : "No reminders are due in the next 7 days.",
      bullets(upcoming, ""),
      "",
      "Next step: open Reminders to complete, reschedule or repeat a reminder."
    ]
      .filter((line) => line !== "")
      .join("\n");
  }

  if (has(/calendar|event|meeting|appointment|schedule|birthday|plan/)) {
    const eventLines = data.events.map(
      (event) =>
        `${event.title} — ${format(event.start, "EEE, d MMM, h:mm a")}${
          event.location ? ` at ${event.location}` : ""
        }`
    );
    return [
      eventLines.length > 0
        ? `You have ${eventLines.length} event${eventLines.length === 1 ? "" : "s"} in the next 7 days.`
        : "You have no events in the next 7 days.",
      "",
      bullets(eventLines, "Your calendar is clear for the coming week."),
      "",
      "Next step: open Calendar to add anything that needs a fixed time."
    ].join("\n");
  }

  if (has(/task|todo|to-do|focus|priority|today|overdue|what should i do|next/)) {
    const dueLines = data.dueTasks.map(
      (task) =>
        `${task.title} — ${task.priority} priority${
          task.dueDate ? `, ${format(task.dueDate, "d MMM")}` : ""
        }`
    );
    const overdueLines = data.overdueTasks.map((task) => task.title);
    return [
      `You have ${data.openTaskCount} open task${data.openTaskCount === 1 ? "" : "s"}.`,
      "",
      overdueLines.length > 0
        ? `Overdue (${overdueLines.length}): ${overdueLines.join(", ")}`
        : "Nothing is overdue.",
      "",
      dueLines.length > 0
        ? "Due today or carried over:"
        : "Nothing is due today.",
      bullets(dueLines, ""),
      "",
      dueLines.length > 0
        ? "Next step: finish the smallest overdue task first, then choose one meaningful task for the day."
        : "Next step: add a task only if it genuinely matters today."
    ]
      .filter((line) => line !== "")
      .join("\n");
  }

  if (has(/note|find|search|where|password|reference|remember/)) {
    const noteMatches = data.matchingNotes.map(
      (note) => `${note.title}: ${note.content.slice(0, 180)}`
    );
    const documentMatches = data.matchingDocuments.map(
      (document) =>
        `${document.title} (${document.category}) — open Documents to view the file`
    );
    return [
      noteMatches.length > 0 || documentMatches.length > 0
        ? "I found these matches in your saved data:"
        : "I could not find a matching note or document for those words.",
      "",
      bullets(noteMatches, ""),
      bullets(documentMatches, ""),
      "",
      "Next step: open Notes or Documents to view the full item. Private file contents are never sent to an external service."
    ]
      .filter((line) => line !== "")
      .join("\n");
  }

  if (has(/summary|overview|status|everything|brief|catch me up/)) {
    return [
      `Here is your current DAYWISE snapshot for ${format(data.now, "EEEE, d MMMM")}.`,
      "",
      `• ${data.openTaskCount} open task${data.openTaskCount === 1 ? "" : "s"}, ${data.overdueTasks.length} overdue`,
      `• ${data.reminders.length} reminder${data.reminders.length === 1 ? "" : "s"} in the next 7 days`,
      `• ${data.events.length} event${data.events.length === 1 ? "" : "s"} in the next 7 days`,
      `• ${data.expiringDocuments.length} document${data.expiringDocuments.length === 1 ? "" : "s"} expiring within 60 days`,
      `• Monthly cashflow ${formatCurrency(cashflow, currency)}`,
      `• ${data.goals.length} savings goal${data.goals.length === 1 ? "" : "s"} and ${data.investments.length} investment record${data.investments.length === 1 ? "" : "s"}`,
      "",
      data.overdueTasks.length > 0
        ? "Start with the overdue tasks, then check expiring documents."
        : "Nothing is overdue. Choose the next task that matters most and keep the rest calm."
    ].join("\n");
  }

  return [
    `I can answer from your saved DAYWISE data. Right now you have ${data.openTaskCount} open task${
      data.openTaskCount === 1 ? "" : "s"
    }, ${data.reminders.length} upcoming reminder${
      data.reminders.length === 1 ? "" : "s"
    }, and ${data.documentCount} document${data.documentCount === 1 ? "" : "s"}.`,
    "",
    "Try asking:",
    "• What should I focus on today?",
    "• How is my money this month?",
    "• Which documents are expiring?",
    "• What is on my calendar this week?",
    "",
    "I only use data saved in this DAYWISE account."
  ].join("\n");
}

async function askOllama(query: string, context: string): Promise<string | null> {
  const baseUrl = process.env.OLLAMA_URL?.trim();
  const model = process.env.OLLAMA_MODEL?.trim() || "llama3.2";
  if (!baseUrl) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);

  try {
    const response = await fetch(`${baseUrl.replace(/\/+$/, "")}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        stream: false,
        options: { temperature: 0.2 },
        messages: [
          {
            role: "system",
            content:
              "You are the DAYWISE assistant, a calm personal life-management helper. Answer using only the provided user data. Never invent tasks, events, documents, balances or dates. If the data is missing, say so. Be concise, practical and specific. Suggest one clear next step. Do not expose internal IDs. Amounts are in the user's currency."
          },
          {
            role: "user",
            content: `User data:\n${context}\n\nQuestion: ${query}`
          }
        ]
      })
    });

    if (!response.ok) return null;
    const data = (await response.json()) as { message?: { content?: string } };
    const answer = data.message?.content?.trim();
    return answer ? answer.slice(0, 8_000) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function askAssistant(
  user: AssistantUser,
  query: string
): Promise<AssistantAnswer> {
  const data = await loadAssistantData(user, query);
  const context = contextForModel(data, user);
  const localAnswer = await askOllama(query, context);

  if (localAnswer) {
    return { answer: localAnswer, source: "local-ai" };
  }

  return { answer: ruleBasedAnswer(query, data, user), source: "rules" };
}
