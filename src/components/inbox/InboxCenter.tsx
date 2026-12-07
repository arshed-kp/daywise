"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { motion, useAnimationControls } from "framer-motion";
import { toast } from "sonner";
import {
  AlertTriangle,
  Bell,
  BellRing,
  CalendarClock,
  Check,
  CheckCheck,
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
  X,
  ListChecks,
  Trash2,
  Settings as SettingsIcon
} from "lucide-react";
import { approveInboxItem, dismissInboxItem } from "@/actions/inbox";
import { restoreInboxItem } from "@/actions/inbox-extra";
import {
  markAllOverdueDone,
  moveOverdueToTomorrow,
  setReminderForDocument,
  moveYesterdayPlanToToday
} from "@/actions/inbox-phase2";
import { markAllInboxRead, clearInfoInboxItems } from "@/actions/inbox-bulk";
import { updateNotificationSettings } from "@/actions/inbox-settings";
import { createFromQuickAdd } from "@/actions/inbox-quickadd";
import { createPlanItemAction } from "@/actions/plan";
import { completeReminderAction } from "@/actions/reminders";
import type { InboxAction, InboxFeedItem, InboxType } from "@/lib/inbox-feed";
import { parseQuickAdd, type QuickAddResult } from "@/lib/quick-add";
import { isWithinQuietHours, type NotificationSettings } from "@/lib/notification-settings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

type Tab = "all" | "action" | "alerts" | "suggestions" | "done";
type SnoozePreset = "1h" | "tomorrow" | "week";

type ResolvedItem = { id: string; title: string; status: string; updatedAt: string };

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
  const part =
    h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : h < 21 ? "Good evening" : "Good night";
  const Icon = h < 12 ? Sun : h < 17 ? CloudSun : Moon;
  return { text: `${part}, ${name.split(" ")[0]}.`, Icon };
}

const SNOOZE_KEY = "daywise_inbox_snooze";
const DONE_KEY = "daywise_inbox_done";
const SNOOZE_COUNT_KEY = "daywise_inbox_snooze_counts";
const TIP_KEY = "daywise_inbox_tip_closed";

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
  name,
  settings,
  resolved
}: {
  items: InboxFeedItem[];
  name: string;
  settings: NotificationSettings;
  resolved: ResolvedItem[];
}) {
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const [snoozed, setSnoozed] = useState<Record<string, number>>({});
  const [doneLocal, setDoneLocal] = useState<Set<string>>(new Set());
  const [snoozeCounts, setSnoozeCounts] = useState<Record<string, number>>({});
  const [quietDismissed, setQuietDismissed] = useState<Set<string>>(new Set());
  const [tipClosed, setTipClosed] = useState(false);
  const [quickText, setQuickText] = useState("");
  const [quickSuggestion, setQuickSuggestion] = useState<QuickAddResult | null>(null);
  const [showPlan, setShowPlan] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [draft, setDraft] = useState<NotificationSettings>(settings);
  const [notifEnabled, setNotifEnabled] = useState(false);
  const controls = useAnimationControls();

  useEffect(() => {
    try {
      const s = localStorage.getItem(SNOOZE_KEY);
      if (s) setSnoozed(JSON.parse(s));
      const d = localStorage.getItem(DONE_KEY);
      if (d) setDoneLocal(new Set(JSON.parse(d)));
      const c = localStorage.getItem(SNOOZE_COUNT_KEY);
      if (c) setSnoozeCounts(JSON.parse(c));
      setTipClosed(localStorage.getItem(TIP_KEY) === "1");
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
  const bumpSnooze = (type: string) => {
    setSnoozeCounts((prev) => {
      const next = { ...prev, [type]: (prev[type] ?? 0) + 1 };
      try {
        localStorage.setItem(SNOOZE_COUNT_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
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
    const actionable = visible.filter((i) => i.needsAction).sort((a, b) => a.sortAt - b.sortAt);
    if (actionable[0]) return actionable[0];
    return visible.find((i) => i.group === "today") ?? null;
  }, [visible]);

  const todayPlan = useMemo(
    () => visible.filter((i) => i.group === "today").sort((a, b) => a.sortAt - b.sortAt),
    [visible]
  );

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
    void item;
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
    bumpSnooze(item.type);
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

  const confirmDo = (message: string, fn: () => void | Promise<void>) => {
    if (typeof window !== "undefined" && window.confirm(message)) {
      void fn();
    }
  };

  const enableBrowser = async () => {
    if (typeof Notification === "undefined") {
      toast.error("This browser cannot show alerts.");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      setNotifEnabled(true);
      toast.success("Browser alerts are on.");
    } else {
      toast.error("Alerts were not allowed.");
    }
  };

  useEffect(() => {
    if (!notifEnabled) return;
    if (!settings.alerts) return;
    if (isWithinQuietHours(settings)) return;
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const top = visible.find((i) => i.needsAction);
    if (!top) return;
    const key = `daywise_notified_${top.id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* ignore */
    }
    new Notification("DAYWISE", { body: top.title });
  }, [visible, notifEnabled, settings]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (!focus) return;
      if (e.key === "d" || e.key === "D") markDone(focus);
      else if (e.key === "s" || e.key === "S") snooze(focus, "tomorrow");
      else if (e.key === "Enter") window.location.href = focus.source.href;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const submitQuick = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseQuickAdd(quickText);
    if (!parsed) {
      toast.error("Try “Dentist Friday 4pm”.");
      return;
    }
    setQuickSuggestion(parsed);
  };

  const approveQuick = async () => {
    if (!quickSuggestion) return;
    const fd = new FormData();
    fd.set("title", quickSuggestion.title);
    fd.set("date", quickSuggestion.date);
    fd.set("time", quickSuggestion.time);
    fd.set("kind", quickSuggestion.kind);
    const res = await createFromQuickAdd(fd);
    if (res.ok) {
      toast.success("Added to your calendar.");
      setQuickSuggestion(null);
      setQuickText("");
    } else {
      toast.error(res.message ?? "Could not add that.");
    }
  };

  const approvePlan = async () => {
    for (const item of todayPlan) {
      const fd = new FormData();
      const when = format(new Date(item.sortAt), "h:mm a");
      fd.set("text", `${when} ${item.title}`);
      fd.set("date", format(new Date(), "yyyy-MM-dd"));
      try {
        await createPlanItemAction(fd);
      } catch {
        /* ignore */
      }
    }
    toast.success("Your day plan is set.");
    setShowPlan(false);
  };

  const saveSettings = async () => {
    const res = await updateNotificationSettings(draft);
    if (res.ok) toast.success("Settings saved.");
    else toast.error(res.message ?? "Could not save.");
  };

  const g = greeting(name);
  const tabs: { key: Tab; label: string }[] = [
    { key: "all", label: "All" },
    { key: "action", label: "Needs action" },
    { key: "alerts", label: "Alerts" },
    { key: "suggestions", label: "Suggestions" },
    { key: "done", label: "Done" }
  ];

  const quietType = Object.entries(snoozeCounts).find(
    ([type, n]) => n >= 3 && !quietDismissed.has(type)
  );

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
            <div className={cn("relative rounded-xl p-2.5", meta.ring)}>
              <Icon className="h-4 w-4" />
              {item.read === false ? (
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-blue-500 ring-2 ring-card" />
              ) : null}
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
                        <Check className="h-3.5 w-3.5" /> Done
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
        <div className="flex items-center gap-2">
          <Button size="sm" variant="ghost" onClick={() => setShowSettings((v) => !v)}>
            <SettingsIcon className="h-4 w-4" />
          </Button>
          <Link
            href="/inbox?view=classic"
            className="shrink-0 text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
          >
            Switch to classic view
          </Link>
        </div>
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
          <div className="flex flex-wrap gap-2 sm:col-span-3">
            <Button size="sm" variant="outline" onClick={() => setShowPlan(true)}>
              <ListChecks className="h-4 w-4" /> Plan my day
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => confirmDo("Mark everything as read?", () => void markAllInboxRead())}
            >
              <CheckCheck className="h-4 w-4" /> Mark all as read
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => confirmDo("Move all overdue reminders to tomorrow?", () => void moveOverdueToTomorrow())}
            >
              <Clock className="h-4 w-4" /> Snooze overdue to tomorrow
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                confirmDo("Clear info items?", () => {
                  setDoneLocal(new Set([...doneLocal, ...visible.filter((i) => i.type === "info").map((i) => i.id)]));
                  void clearInfoInboxItems();
                })
              }
            >
              <Trash2 className="h-4 w-4" /> Clear info items
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <form onSubmit={submitQuick} className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Sparkles className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-yellow-500" />
              <Input
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
                placeholder="Add anything, like “Dentist Friday 4pm”"
                className="pl-9"
              />
            </div>
            <Button type="submit" size="sm">
              Suggest
            </Button>
          </form>
          {quickSuggestion ? (
            <div className="mt-3 rounded-xl border border-yellow-200 bg-yellow-50 p-3">
              <p className="text-xs font-medium text-navy-950">
                Add “{quickSuggestion.title}” as a {quickSuggestion.kind} on{" "}
                {quickSuggestion.date} at {quickSuggestion.time}?
              </p>
              <div className="mt-2 flex gap-2">
                <Button size="sm" onClick={() => void approveQuick()}>
                  <Check className="h-3.5 w-3.5" /> Approve
                </Button>
                <Button size="sm" variant="outline" onClick={() => setQuickSuggestion(null)}>
                  <X className="h-3.5 w-3.5" /> No
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {showPlan ? (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <ListChecks className="h-4 w-4 text-primary" /> Suggested order for today
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {todayPlan.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nothing planned for today yet.</p>
            ) : (
              todayPlan.map((item, idx) => (
                <div key={item.id} className="flex items-center gap-2 text-xs">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/20 text-[10px] font-semibold text-primary">
                    {idx + 1}
                  </span>
                  <span className="text-muted-foreground">{item.time}</span>
                  <span className="min-w-0 flex-1 truncate text-navy-950">{item.title}</span>
                </div>
              ))
            )}
            <div className="flex gap-2 pt-1">
              <Button size="sm" onClick={() => void approvePlan()}>
                Approve plan
              </Button>
              <Button size="sm" variant="outline" onClick={() => setShowPlan(false)}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {showSettings ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <BellRing className="h-4 w-4 text-primary" /> Notification settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(
              [
                ["alerts", "Alerts"],
                ["documentExpiry", "Document expiry"],
                ["dailySummary", "Daily summary"],
                ["suggestions", "Suggestions"],
                ["weeklyReview", "Weekly review"]
              ] as [keyof NotificationSettings, string][]
            ).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between text-sm">
                <span className="text-slate-700">{label}</span>
                <input
                  type="checkbox"
                  checked={!!draft[key]}
                  onChange={(e) => setDraft({ ...draft, [key]: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                />
              </label>
            ))}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs">Quiet from</Label>
                <Input
                  type="time"
                  value={draft.quietStart}
                  onChange={(e) => setDraft({ ...draft, quietStart: e.target.value })}
                  className="h-9"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Quiet until</Label>
                <Input
                  type="time"
                  value={draft.quietEnd}
                  onChange={(e) => setDraft({ ...draft, quietEnd: e.target.value })}
                  className="h-9"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Summary time</Label>
                <Input
                  type="time"
                  value={draft.summaryTime}
                  onChange={(e) => setDraft({ ...draft, summaryTime: e.target.value })}
                  className="h-9"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => void saveSettings()}>
                Save
              </Button>
              <Button size="sm" variant="outline" onClick={() => void enableBrowser()}>
                <Bell className="h-4 w-4" /> Enable browser alerts
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {quietType ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-xs text-orange-800">
          <span>You keep snoozing {typeMeta[quietType[0] as InboxType]?.label.toLowerCase() ?? "these"} alerts.</span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setQuietDismissed(new Set([...quietDismissed, quietType[0]]))}
            >
              Show fewer
            </Button>
          </div>
        </div>
      ) : null}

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

      <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
        <div className="space-y-4">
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
            <div className="relative sm:w-56">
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

        <div className="space-y-5">
          {!tipClosed ? (
            <Card className="border-blue-100 bg-blue-50/50">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1 text-xs leading-relaxed text-slate-600">
                    <p className="font-medium text-navy-900">A quick tip</p>
                    <p>Swipe a card right to finish it, left to snooze.</p>
                    <p>Press D, S or Enter on desktop.</p>
                    <p>Nothing changes until you approve.</p>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    aria-label="Close tip"
                    onClick={() => {
                      setTipClosed(true);
                      try {
                        localStorage.setItem(TIP_KEY, "1");
                      } catch {
                        /* ignore */
                      }
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recently reviewed</CardTitle>
            </CardHeader>
            <CardContent>
              {resolved.length === 0 ? (
                <div className="flex flex-col items-center rounded-xl border border-dashed bg-muted/30 px-3 py-6 text-center">
                  <CheckCircle2 className="h-5 w-5 text-muted-foreground" />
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
                        <p className="truncate text-xs font-medium text-slate-700">{item.title}</p>
                        <p className="mt-0.5 text-[10px] capitalize text-muted-foreground">
                          {item.status}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-[10px]"
                        onClick={() => {
                          const fd = new FormData();
                          fd.set("id", item.id);
                          void restoreInboxItem(fd);
                        }}
                      >
                        Restore
                      </Button>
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