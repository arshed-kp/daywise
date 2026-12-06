"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion, useAnimationControls } from "framer-motion";
import { toast } from "sonner";
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  Lightbulb,
  MoreVertical,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Moon,
  CloudSun,
  X
} from "lucide-react";
import { approveInboxItem, dismissInboxItem } from "@/actions/inbox";
import { restoreInboxItem } from "@/actions/inbox-extra";
import {
  markAllOverdueDone,
  moveOverdueToTomorrow,
  setReminderForDocument,
  moveYesterdayPlanToToday
} from "@/actions/inbox-phase2";
import { completeReminderAction } from "@/actions/reminders";
import type { InboxAction, InboxFeedItem, InboxType } from "@/lib/inbox-feed";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

type Tab = "all" | "action" | "alerts" | "suggestions" | "done";
type SnoozePreset = "1h" | "tomorrow" | "week";

const typeMeta: Record<
  InboxType,
  { label: string; icon: typeof Bell; chip: string; ring: string }
> = {
  alert: { label: "Alert", icon: AlertTriangle, chip: "bg-rose-50 text-rose-700", ring: "bg-rose-100 text-rose-600" },
  soon: { label: "Soon", icon: Clock, chip: "bg-orange-50 text-orange-700", ring: "bg-orange-100 text-orange-600" },
  today: { label: "Today", icon: CalendarClock, chip: "bg-blue-50 text-blue-700", ring: "bg-blue-100 text-blue-600" },
  suggestion: { label: "Suggestion", icon: Lightbulb, chip: "bg-yellow-50 text-yellow-700", ring: "bg-yellow-100 text-yellow-600" },
  info: { label: "Info", icon: Bell, chip: "bg-slate-100 text-slate-600", ring: "bg-slate-100 text-slate-500" },
  done: { label: "Done", icon: CheckCircle2, chip: "bg-emerald-50 text-emerald-700", ring: "bg-emerald-100 text-emerald-600" }
};

const groupMeta: { key: InboxFeedItem["group"]; label: string }[] = [
  { key: "urgent", label: "Urgent" },
  { key: "today", label: "Today" },
  { key: "soon", label: "Coming up" },
  { key: "earlier", label: "Earlier" },
  { key: "done", label: "Done" }
];

function greeting(name: string) {
  const h = new Date().getHours();
  const part = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  const Icon = h < 12 ? Sun : h < 17 ? CloudSun : Moon;
  return { text: `${part}, ${name.split(" ")[0]}.`, Icon };
}

const SNOOZE_KEY = "daywise_inbox_snooze";
const DONE_KEY = "daywise_inbox_done";

function presetUntil(preset: SnoozePreset): number {
  const now = new Date();
  if (preset === "1h") return now.getTime() + 60 * 60 * 1000;
  if (preset === "tomorrow") {
    const t = new Date(now);
    t.setDate(t.getDate() + 1);
    t.setHours(9, 0, 0, 0);
    return t.getTime();
  }
  return now.getTime() + 7 * 24 * 60 * 60 * 1000;
}

export function InboxCenter({
  items,
  name
}: {
  items: InboxFeedItem[];
  name: string;
}) {
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const [snoozed, setSnoozed] = useState<Record<string, number>>({});
  const [doneLocal, setDoneLocal] = useState<Set<string>>(new Set());
  const controls = useAnimationControls();

  useEffect(() => {
    try {
      const s = localStorage.getItem(SNOOZE_KEY);
      if (s) setSnoozed(JSON.parse(s));
      const d = localStorage.getItem(DONE_KEY);
      if (d) setDoneLocal(new Set(JSON.parse(d)));
    } catch {
      /* ignore */
    }
  }, []);

  const persistSnooze = (next: Record<string, number>) => {
    setSnoozed(next);
    try {
      localStorage.setItem(SNOOZE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const persistDone = (next: Set<string>) => {
    setDoneLocal(next);
    try {
      localStorage.setItem(DONE_KEY, JSON.stringify([...next]));
    } catch {
      /* ignore */
    }
  };

  const visible = useMemo(() => {
    const now = Date.now();
    return items.filter((i) => {
      if (doneLocal.has(i.id)) return false;
      const until = snoozed[i.id];
      if (until && until > now) return false;
      return true;
    });
  }, [items, snoozed, doneLocal]);

  const counts = useMemo(() => {
    const needsAction = visible.filter((i) => i.needsAction).length;
    const today = visible.filter((i) => i.type === "today" || i.group === "today").length;
    const coming = visible.filter((i) => i.group === "soon").length;
    return { needsAction, today, coming };
  }, [visible]);

  const focus = useMemo(() => {
    const actionable = visible
      .filter((i) => i.needsAction)
      .sort((a, b) => a.sortAt - b.sortAt);
    if (actionable[0]) return actionable[0];
    return visible.find((i) => i.group === "today") ?? null;
  }, [visible]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visible.filter((i) => {
      if (tab === "action" && !i.needsAction) return false;
      if (tab === "alerts" && i.type !== "alert") return false;
      if (tab === "suggestions" && i.type !== "suggestion") return false;
      if (tab === "done" && i.type !== "done") return false;
      if (q && !`${i.title} ${i.why}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [visible, tab, query]);

  const runAction = async (action: InboxAction, item?: InboxFeedItem) => {
    const fd = new FormData();
    if (item) fd.set("id", item.id.replace(/^(rem|task|doc|event|note|inbox)-/, ""));
    switch (action.kind) {
      case "approve":
        fd.set("id", action.id);
        await approveInboxItem(fd);
        break;
      case "dismiss":
        fd.set("id", action.id);
        await dismissInboxItem(fd);
        break;
      case "restore":
        fd.set("id", action.id);
        await restoreInboxItem(fd);
        break;
      case "complete-reminder":
        fd.set("id", action.id);
        await completeReminderAction(fd);
        break;
      case "overdue-done":
        await markAllOverdueDone();
        break;
      case "overdue-tomorrow":
        await moveOverdueToTomorrow();
        break;
      case "doc-reminder":
        fd.set("id", action.id);
        await setReminderForDocument(fd);
        break;
      case "plan-move-today":
        await moveYesterdayPlanToToday();
        break;
      case "link":
        window.location.href = action.href;
        break;
    }
  };

  const undoFor = async (item: InboxFeedItem) => {
    const a = item.main.action;
    if (a.kind === "complete-reminder") {
      const fd = new FormData();
      fd.set("id", a.id);
      await completeReminderAction(fd);
    } else if (a.kind === "approve" || a.kind === "dismiss") {
      const fd = new FormData();
      fd.set("id", a.id);
      await restoreInboxItem(fd);
    }
  };

  const markDone = (item: InboxFeedItem) => {
    const a = item.main.action;
    if (a.kind === "link") {
      persistDone(new Set([...doneLocal, item.id]));
      toast("Marked done.", {
        action: { label: "Undo", onClick: () => persistDone(new Set([...doneLocal].filter((x) => x !== item.id))) }
      });
      return;
    }
    void runAction(a, item);
    toast("Done.", { action: { label: "Undo", onClick: () => void undoFor(item) } });
  };

  const snooze = (item: InboxFeedItem, preset: SnoozePreset) => {
    persistSnooze({ ...snoozed, [item.id]: presetUntil(preset) });
    const label = preset === "1h" ? "for an hour" : preset === "tomorrow" ? "until tomorrow" : "for a week";
    toast(`Snoozed ${label}.`, {
      action: {
        label: "Undo",
        onClick: () => {
          const next = { ...snoozed };
          delete next[item.id];
          persistSnooze(next);
        }
      }
    });
  };

  const dismiss = (item: InboxFeedItem) => {
    const a = item.main.action;
    if (a.kind === "dismiss") {
      void runAction(a, item);
      toast("Dismissed.", { action: { label: "Undo", onClick: () => void undoFor(item) } });
    } else {
      persistDone(new Set([...doneLocal, item.id]));
      toast("Dismissed.", {
        action: { label: "Undo", onClick: () => persistDone(new Set([...doneLocal].filter((x) => x !== item.id))) }
      });
    }
  };

  const onDragEnd = (item: InboxFeedItem, info: { offset: { x: number } }) => {
    if (info.offset.x > 120) markDone(item);
    else if (info.offset.x < -120) snooze(item, "tomorrow");
    void controls.start({ x: 0 });
  };

  const g = greeting(name);
  const tabs: { key: Tab; label: string }[] = [
    { key: "all", label: "All" },
    { key: "action", label: "Needs action" },
    { key: "alerts", label: "Alerts" },
    { key: "suggestions", label: "Suggestions" },
    { key: "done", label: "Done" }
  ];

  const renderButton = (label: string, action: InboxAction, item: InboxFeedItem, variant?: "default" | "outline") => (
    <Button
      key={label}
      size="sm"
      variant={variant}
      onClick={() => {
        if (action.kind === "link") window.location.href = action.href;
        else if (action.kind === "overdue-done" || action.kind === "overdue-tomorrow" || action.kind === "plan-move-today") {
          void runAction(action);
          toast("Done.");
        } else void runAction(action, item);
      }}
    >
      {label}
    </Button>
  );

  const renderCard = (item: InboxFeedItem) => {
    const meta = typeMeta[item.type];
    const Icon = meta.icon;
    const a = item.main.action;
    const isForm = a.kind !== "link";
    const mainLabel =
      a.kind === "restore" ? "Restore" : a.kind === "complete-reminder" ? "Done" : a.kind === "doc-reminder" ? "Set reminder" : a.kind === "plan-move-today" ? "Move to today" : "Approve";
    return (
      <motion.div
        key={item.id}
        layout
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.2}
        animate={controls}
        onDragEnd={(_, info) => onDragEnd(item, info)}
        className="relative touch-pan-y"
      >
        <div className="absolute inset-0 flex items-center justify-between rounded-2xl px-4 text-xs font-medium">
          <span className="flex items-center gap-1 text-emerald-600">
            <Check className="h-4 w-4" /> Done
          </span>
          <span className="flex items-center gap-1 text-orange-500">
            Snooze <Clock className="h-4 w-4" />
          </span>
        </div>
        <div className="relative rounded-2xl border bg-card p-4 shadow-soft">
          <div className="flex items-start gap-3">
            <div className={cn("rounded-xl p-2.5", meta.ring)}>
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium text-navy-950">{item.title}</p>
                <span className={cn("rounded-full px-1.5 py-0 text-[10px] font-medium", meta.chip)}>
                  {meta.label}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.why}</p>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {item.time}
                </span>
                <Link href={item.source.href} className="font-medium text-primary hover:underline">
                  {item.source.label}
                </Link>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {isForm ? (
                  <Button size="sm" onClick={() => markDone(item)}>
                    {a.kind === "restore" ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" /> Restore
                      </>
                    ) : (
                      <>
                        <Check className="h-3.5 w-3.5" /> {mainLabel}
                      </>
                    )}
                  </Button>
                ) : (
                  <Button size="sm" asChild>
                    <Link href={a.href}>{item.main.label}</Link>
                  </Button>
                )}
                {item.actions?.map((extra) => renderButton(extra.label, extra.action, item, "outline"))}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="More">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => markDone(item)}>
                      <Check className="h-4 w-4" /> Mark done
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => snooze(item, "1h")}>
                      <Clock className="h-4 w-4" /> Snooze 1 hour
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => snooze(item, "tomorrow")}>
                      <Clock className="h-4 w-4" /> Snooze until tomorrow
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => snooze(item, "week")}>
                      <Clock className="h-4 w-4" /> Snooze a week
                    </DropdownMenuItem>
                    {a.kind === "dismiss" ? (
                      <DropdownMenuItem onClick={() => dismiss(item)}>
                        <X className="h-4 w-4" /> Dismiss
                      </DropdownMenuItem>
                    ) : null}
                    <DropdownMenuItem asChild>
                      <Link href={item.source.href}>
                        <FileText className="h-4 w-4" /> Open source
                      </Link>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    );
  };

  return (
    <div className="page-shell space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <g.Icon className="h-5 w-5 text-yellow-500" />
          <h1 className="text-lg font-semibold text-navy-950">{g.text}</h1>
        </div>
        <Link
          href="/inbox?view=classic"
          className="shrink-0 text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
        >
          Switch to classic view
        </Link>
      </div>

      <Card className="border-yellow-100 bg-gradient-to-br from-yellow-50 to-card">
        <CardContent className="grid gap-3 p-4 sm:grid-cols-3">
          <div className="rounded-xl bg-card/70 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">Needs action</p>
            <p className="mt-1 text-xl font-semibold text-navy-950">{counts.needsAction}</p>
          </div>
          <div className="rounded-xl bg-card/70 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">Today</p>
            <p className="mt-1 text-xl font-semibold text-navy-950">{counts.today}</p>
          </div>
          <div className="rounded-xl bg-card/70 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">Coming up</p>
            <p className="mt-1 text-xl font-semibold text-navy-950">{counts.coming}</p>
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-3">
            {counts.needsAction} alert{counts.needsAction === 1 ? "" : "s"}, {counts.today} thing
            {counts.today === 1 ? "" : "s"} today, {counts.coming} suggestion
            {counts.coming === 1 ? "" : "s"}.
          </p>
        </CardContent>
      </Card>

      {focus ? (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" /> Focus now
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-navy-950">{focus.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {focus.why} {focus.time}
              </p>
            </div>
            {focus.main.action.kind === "link" ? (
              <Button asChild className="shrink-0">
                <Link href={focus.main.action.href}>Open</Link>
              </Button>
            ) : (
              <Button className="shrink-0" onClick={() => markDone(focus)}>
                {focus.main.label}
              </Button>
            )}
          </CardContent>
        </Card>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((t) => (
            <Button
              key={t.key}
              size="sm"
              variant={tab === t.key ? "secondary" : "ghost"}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </Button>
          ))}
        </div>
        <div className="relative sm:w-64">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            className="pl-9"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-center">
            <CheckCircle2 className="h-8 w-8 text-emerald-500" />
            <p className="mt-3 text-sm font-medium text-navy-950">You are all caught up.</p>
            <p className="mt-1 text-xs text-muted-foreground">Nothing needs your attention.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {groupMeta.map((grp) => {
            const groupItems = filtered.filter((i) => i.group === grp.key);
            if (groupItems.length === 0) return null;
            return (
              <section key={grp.key} className="space-y-3">
                <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {grp.label}
                </h2>
                <div className="space-y-3">{groupItems.map(renderCard)}</div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}