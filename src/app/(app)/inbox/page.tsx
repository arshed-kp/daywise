import type { Metadata } from "next";
import Link from "next/link";
import {
  BellRing,
  Check,
  CheckCircle2,
  CheckSquare,
  FileText,
  Inbox,
  Sparkles,
  X
} from "lucide-react";
import { approveInboxItem, dismissInboxItem } from "@/actions/inbox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { syncInboxSuggestions } from "@/lib/inbox";
import { formatDateTime } from "@/lib/dates";
import { safeJsonParse } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Inbox"
};

type ItemPayload = {
  documentId?: string;
  taskId?: string;
};

const kindLabel: Record<string, string> = {
  "document-expiry": "Suggested reminder",
  "task-followup": "Suggested reminder",
  document: "Document review"
};

export default async function InboxPage() {
  const user = await requireUser();
  await syncInboxSuggestions(user.id);

  const [pending, resolved] = await Promise.all([
    db.inboxItem.findMany({
      where: { userId: user.id, status: "pending" },
      orderBy: { createdAt: "desc" }
    }),
    db.inboxItem.findMany({
      where: { userId: user.id, status: { not: "pending" } },
      orderBy: { updatedAt: "desc" },
      take: 10
    })
  ]);

  return (
    <div className="page-shell">
      <PageHeader
        title="Inbox"
        description="A quiet review queue for suggested actions, document details and things that need approval."
      />

      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Review queue</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Nothing is added or changed until you approve it.
              </p>
            </div>
            <Badge variant={pending.length > 0 ? "amber" : "green"}>
              {pending.length} pending
            </Badge>
          </CardHeader>
          <CardContent>
            {pending.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="Inbox is clear"
                description="DAYWISE will suggest reminders here when a document is expiring or a task needs a nudge."
              />
            ) : (
              <div className="space-y-3">
                {pending.map((item) => {
                  const payload = safeJsonParse<ItemPayload>(item.payload);
                  const Icon =
                    item.kind === "task-followup"
                      ? CheckSquare
                      : item.kind.startsWith("document")
                        ? FileText
                        : BellRing;

                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border bg-card p-4 transition-colors hover:bg-muted/20"
                    >
                      <div className="flex items-start gap-3">
                        <div className="rounded-xl bg-blue-50 p-2.5 text-blue-700">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-medium text-navy-950">{item.title}</p>
                            <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                              {kindLabel[item.kind] ?? "Suggestion"}
                            </Badge>
                          </div>
                          {item.detail ? (
                            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                              {item.detail}
                            </p>
                          ) : null}
                          <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                            <span>{formatDateTime(item.createdAt)}</span>
                            {payload?.documentId ? (
                              <Link
                                href={`/documents/${payload.documentId}`}
                                className="font-medium text-primary hover:underline"
                              >
                                Open document
                              </Link>
                            ) : null}
                            {payload?.taskId ? (
                              <Link
                                href="/tasks"
                                className="font-medium text-primary hover:underline"
                              >
                                Open tasks
                              </Link>
                            ) : null}
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <form action={approveInboxItem}>
                              <input type="hidden" name="id" value={item.id} />
                              <Button type="submit" size="sm">
                                <Check className="h-3.5 w-3.5" />
                                {item.kind === "document" ? "Mark reviewed" : "Approve"}
                              </Button>
                            </form>
                            <form action={dismissInboxItem}>
                              <input type="hidden" name="id" value={item.id} />
                              <Button type="submit" size="sm" variant="outline">
                                <X className="h-3.5 w-3.5" />
                                Dismiss
                              </Button>
                            </form>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card className="border-blue-100 bg-blue-50/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-blue-600" />
                How the inbox works
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs leading-relaxed text-slate-600">
              <p>
                Suggestions are generated from your own data, including document expiry
                dates and tasks due today.
              </p>
              <p>
                Approving a reminder creates the reminder. Dismissing an item simply hides
                it without changing anything else.
              </p>
              <p className="font-medium text-navy-900">
                Nothing is shared or sent anywhere automatically.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recently reviewed</CardTitle>
            </CardHeader>
            <CardContent>
              {resolved.length === 0 ? (
                <div className="flex flex-col items-center rounded-xl border border-dashed bg-muted/30 px-3 py-6 text-center">
                  <Inbox className="h-5 w-5 text-muted-foreground" />
                  <p className="mt-2 text-xs text-muted-foreground">
                    Reviewed items will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {resolved.map((item) => (
                    <div key={item.id} className="flex items-start gap-2">
                      <CheckCircle2
                        className={
                          item.status === "approved"
                            ? "mt-0.5 h-4 w-4 text-emerald-500"
                            : "mt-0.5 h-4 w-4 text-slate-300"
                        }
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-slate-700">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-[10px] capitalize text-muted-foreground">
                          {item.status} · {formatDateTime(item.updatedAt)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
