import type { Metadata } from "next";
import Link from "next/link";
import {
  BellRing,
  CalendarDays,
  FolderLock,
  ListChecks,
  Lock,
  Send,
  ShieldCheck,
  Sparkles,
  Wallet
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { askAssistant } from "@/lib/assistant";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";

export const metadata: Metadata = {
  title: "Assistant"
};

const suggestions = [
  "What should I focus on today?",
  "How is my money this month?",
  "Which documents are expiring?",
  "What is on my calendar this week?",
  "Give me a quick overview of everything"
];

const abilities = [
  { icon: ListChecks, label: "Tasks due, overdue and priorities" },
  { icon: CalendarDays, label: "Events and reminders in the week ahead" },
  { icon: FolderLock, label: "Expiring documents and saved paperwork" },
  { icon: Wallet, label: "Monthly spending, budgets, goals and investments" },
  { icon: BellRing, label: "Specific details stored in notes and documents" }
];

export default async function AssistantPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const rawQuery = Array.isArray(params.q) ? params.q[0] : params.q;
  const query = rawQuery?.trim().slice(0, 2000) ?? "";
  const result = query ? await askAssistant(user, query) : null;
  const isLocalAi = result?.source === "local-ai";

  return (
    <div className="page-shell">
      <PageHeader
        title="Assistant"
        description="Ask practical questions about your own tasks, calendar, documents and money."
      />

      <Card className="overflow-hidden border-blue-100 bg-gradient-to-br from-white via-blue-50/40 to-white">
        <CardContent className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="rounded-2xl bg-navy-900 p-2.5 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-navy-950">What do you need to know?</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Answers are grounded in the data saved in this account.
              </p>
            </div>
          </div>

          <form action="/assistant" method="get" className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Input
              name="q"
              defaultValue={query}
              placeholder="e.g. What should I focus on today?"
              className="h-11 flex-1 bg-white"
              maxLength={2000}
              required
            />
            <Button type="submit" className="h-11">
              <Send className="h-4 w-4" />
              Ask
            </Button>
          </form>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {suggestions.map((suggestion) => (
              <Button key={suggestion} asChild size="sm" variant="outline" className="bg-white/80">
                <Link href={`/assistant?q=${encodeURIComponent(suggestion)}`}>{suggestion}</Link>
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          {query && result ? (
            <Card>
              <CardHeader className="flex-row items-start justify-between space-y-0">
                <div className="min-w-0">
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-blue-600" />
                    Answer
                  </CardTitle>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                    You asked: {query}
                  </p>
                </div>
                <Badge variant={isLocalAi ? "blue" : "muted"}>
                  {isLocalAi ? "Local AI" : "Built-in rules"}
                </Badge>
              </CardHeader>
              <CardContent>
                <div className="whitespace-pre-wrap text-sm leading-7 text-slate-700">
                  {result.answer}
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2 border-t pt-3 text-[11px] text-muted-foreground">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>
                    Generated {formatDateTime(new Date())} from your saved DAYWISE data.
                  </span>
                  {isLocalAi ? (
                    <span className="inline-flex items-center gap-1">
                      <Lock className="h-3 w-3" />
                      Processed by your configured Ollama instance.
                    </span>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
                  <Sparkles className="h-6 w-6" />
                </div>
                <p className="mt-4 text-base font-semibold text-navy-950">
                  Your data, without the searching
                </p>
                <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
                  Ask about today, money, documents, reminders or anything you have saved.
                  Try one of the suggestions above to begin.
                </p>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">What the assistant can use</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {abilities.map((ability) => {
                const Icon = ability.icon;
                return (
                  <div key={ability.label} className="flex items-start gap-2.5 rounded-xl border p-3">
                    <div className="rounded-lg bg-blue-50 p-1.5 text-blue-700">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600">{ability.label}</p>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="border-blue-100 bg-blue-50/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4 text-blue-600" />
                Privacy first
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs leading-relaxed text-slate-600">
              <p>
                The built-in assistant answers with local rules and reads only your own saved
                data.
              </p>
              <p>
                If you configure Ollama, your question and a data summary are sent only to the
                local Ollama address you set in <code>.env</code>. Nothing goes to an external
                AI provider.
              </p>
              <p className="font-medium text-navy-900">
                Important decisions should always be checked against the original document.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Good questions to ask</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {suggestions.map((suggestion) => (
                <Link
                  key={suggestion}
                  href={`/assistant?q=${encodeURIComponent(suggestion)}`}
                  className="block rounded-xl border border-transparent px-2 py-2 text-xs text-slate-600 transition-colors hover:border-blue-100 hover:bg-blue-50/60 hover:text-navy-900"
                >
                  {suggestion}
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
