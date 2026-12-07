"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BellRing,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  Plus,
  Receipt,
  Repeat2,
  Search,
  Stethoscope,
  Users,
  X
} from "lucide-react";
import {
  clearCompletedRemindersAction,
  completeReminderAction,
  createReminderAction,
  deleteReminderAction,
  snoozeReminderAction,
  updateReminderAction
} from "@/actions/reminders";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ClickableStatCard } from "@/components/ui/clickable-stat-card";
import { Textarea } from "@/components/ui/textarea";
import { friendlyDay, formatTime, relativeTime, toDateTimeLocalValue } from "@/lib/dates";
import { parsePlanInput } from "@/lib/plan-time";
import { useDebouncedValue } from "@/lib/use-debounced";
import { cn } from "@/lib/utils";

type Filter = "all" | "upcoming" | "overdue" | "completed";
type Group = "overdue" | "today" | "tomorrow" | "week" | "later" | "done";

const typeConfig: Record<
  string,
  { label: string; icon: typeof BellRing; dot: string; chip: string }
> = {
  meeting: { label: "Meeting", icon: Users, dot: "bg-blue-500", chip: "bg-blue-50 text-blue-700" },
  doctor: { label: "Doctor", icon: Stethoscope, dot: "bg-rose-500", chip: "bg-rose-50 text-rose-700" },
  document: { label: "Document", icon: FileText, dot: "bg-amber-500", chip: "bg-amber-50 text-amber-700" },
  bill: { label: "Bill", icon: Receipt, dot: "bg-emerald-500", chip: "bg-emerald-50 text-emerald-700" },
  event: { label: "Event", icon: CalendarDays, dot: "bg-navy-600", chip: "bg-navy-50 text-navy-700" },
  other: { label: "Other", icon: BellRing, dot: "bg-slate-400", chip: "bg-slate-100 text-slate-600" }
};

const remindBeforeOptions: { value: string; label: string }[] = [
  { value: "on-the-day", label: "On the day" },
  { value: "1-day", label: "1 day before" },
  { value: "3-days", label: "3 days before" },
  { value: "1-week", label: "1 week before" }
];

const remindBeforeMs: Record<string, number> = {
  "on-the-day": 0,
  "1-day": 24 * 60 * 60 * 1000,
  "3-days": 3 * 24 * 60 * 60 * 1000,
  "1-week": 7 * 24 * 60 * 60 * 1000
};

function toGCalDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}

function googleCalUrl(r: Reminder): string {
  const start = toGCalDate(new Date(r.remindAt));
  const end = toGCalDate(new Date(new Date(r.remindAt).getTime() + 60 * 60 * 1000));
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: r.title,
    dates: `${start}/${end}`,
    details: r.notes ?? ""
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

interface Reminder {
  id: string;
  userId: string;
  title: string;
  notes: string | null;
  remindAt: Date;
  repeat: string;
  type: string;
  remindBefore: string;
  emailReminder: boolean;
  snoozedUntil: Date | null;
  completed: boolean;
  completedAt: Date | null;
  source: string;
  createdAt: Date;
  updatedAt: Date;
}

interface RemindersClientProps {
  initialReminders: Reminder[];
  defaultDate: string;
}

function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function RemindersClient({ initialReminders, defaultDate }: RemindersClientProps) {
  const [filter, setFilter] = useState<Filter>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [reminders, setReminders] = useState(initialReminders);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [editing, setEditing] = useState<Reminder | null>(null);
  const [quickText, setQuickText] = useState("");
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState(defaultDate);
  const [type, setType] = useState("other");
  const [repeat, setRepeat] = useState("none");
  const [remindBefore, setRemindBefore] = useState("1-day");
  const [notes, setNotes] = useState("");
  const [email, setEmail] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const [showAllOverdue, setShowAllOverdue] = useState(false);
  const [moreOptions, setMoreOptions] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const notifiedRef = useRef<Set<string>>(new Set());

  const now = new Date();

  useEffect(() => {
    try {
      const raw = localStorage.getItem("daywise_reminder_notified");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) notifiedRef.current = new Set(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const check = () => {
      const t = Date.now();
      for (const r of reminders) {
        if (r.completed) continue;
        const due = new Date(r.remindAt).getTime();
        const offset = remindBeforeMs[r.remindBefore] ?? 0;
        const notifyAt = due - offset;
        const beforeKey = `${r.id}:before`;
        const atKey = `${r.id}:at`;
        if (t >= notifyAt && t - notifyAt <= 2 * 60 * 1000 && !notifiedRef.current.has(beforeKey)) {
          notifiedRef.current.add(beforeKey);
          notify(r, "before");
        }
        if (t >= due && t - due <= 60 * 1000 && !notifiedRef.current.has(atKey)) {
          notifiedRef.current.add(atKey);
          notify(r, "at");
        }
      }
      try {
        localStorage.setItem("daywise_reminder_notified", JSON.stringify(Array.from(notifiedRef.current)));
      } catch {
        // ignore
      }
    };
    const id = setInterval(check, 15000);
    check();
    return () => clearInterval(id);
  }, [reminders]);

  const notify = (r: Reminder, phase: "before" | "at") => {
    const cfg = typeConfig[r.type] ?? typeConfig.other;
    const titleText = phase === "before" ? `${r.title} is coming up` : `${r.title} now`;
    const body = `${cfg.label} · ${friendlyDay(r.remindAt)} ${formatTime(r.remindAt)}`;
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
      try {
        new Notification(titleText, { body, icon: "/favicon.svg", tag: r.id });
      } catch {
        // ignore
      }
    }
    import("sonner").then(({ toast }) => {
      toast(titleText, { description: body, duration: 10000 });
    });
  };

  const upcoming = reminders.filter((r) => !r.completed && new Date(r.remindAt) >= now);
  const overdue = reminders.filter((r) => !r.completed && new Date(r.remindAt) < now);
  const completed = reminders.filter((r) => r.completed);

  const groupOf = (r: Reminder): Group => {
    if (r.completed) return "done";
    const d = new Date(r.remindAt);
    if (d < now) return "overdue";
    if (sameDay(d, now)) return "today";
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    if (sameDay(d, tomorrow)) return "tomorrow";
    return "later";
  };

  const filtered = useMemo(() => {
    return reminders.filter((r) => {
      if (debouncedSearch && !r.title.toLowerCase().includes(debouncedSearch.toLowerCase())) return false;
      if (typeFilter !== "all" && r.type !== typeFilter) return false;
      if (filter === "upcoming") return !r.completed && new Date(r.remindAt) >= now;
      if (filter === "overdue") return !r.completed && new Date(r.remindAt) < now;
      if (filter === "completed") return r.completed;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reminders, debouncedSearch, filter, typeFilter]);

  const groups: { key: Group; label: string }[] = [
    { key: "overdue", label: "Overdue" },
    { key: "today", label: "Today" },
    { key: "tomorrow", label: "Tomorrow" },
    { key: "later", label: "Later" },
    { key: "done", label: "Done" }
  ];

  const handleQuickFill = () => {
    const parsed = parsePlanInput(quickText);
    if (parsed) {
      setTitle(parsed.title);
      const today = new Date();
      const [h, m] = parsed.time.split(":").map(Number);
      today.setHours(h, m, 0, 0);
      setWhen(toDateTimeLocalValue(today));
    } else {
      setTitle(quickText.trim());
    }
  };

  const handleSaveSuccess = () => {
    setSavedMsg(true);
    setTitle("");
    setNotes("");
    setQuickText("");
    setWhen(defaultDate);
    setTimeout(() => setSavedMsg(false), 4000);
  };

  const handleComplete = async (id: string, currentlyCompleted: boolean) => {
    const formData = new FormData();
    formData.set("id", id);
    await completeReminderAction(formData);
    setReminders((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, completed: !currentlyCompleted, completedAt: currentlyCompleted ? null : new Date() } : r
      )
    );
  };

  const handleDelete = async (id: string) => {
    const formData = new FormData();
    formData.set("id", id);
    await deleteReminderAction(formData);
    setReminders((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSnooze = async (id: string, minutes: number) => {
    const formData = new FormData();
    formData.set("id", id);
    formData.set("minutes", String(minutes));
    await snoozeReminderAction(formData);
    setReminders((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, snoozedUntil: new Date(Date.now() + minutes * 60 * 1000), completed: false } : r
      )
    );
  };

  const handleClearCompleted = async () => {
    await clearCompletedRemindersAction();
    setReminders((prev) => prev.filter((r) => !r.completed));
  };

  const handleMarkAllOverdue = async () => {
    if (!window.confirm("Mark all overdue reminders as done?")) return;
    for (const r of overdue) {
      await handleComplete(r.id, false);
    }
  };

  const isPast = when && new Date(when) < now;

  return (
    <div className="grid gap-5 lg:grid-cols-[370px_1fr]">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-yellow-600" />
            New reminder
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Type it, pick a date, and it shows up on your Calendar.
          </p>
        </CardHeader>
        <CardContent>
          <div className="mb-4 space-y-2">
            <Label htmlFor="quick-add" className="text-[11px]">
              Type it like you say it
            </Label>
            <div className="flex gap-2">
              <Input
                id="quick-add"
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleQuickFill();
                  }
                }}
                placeholder="Doctor tomorrow 5pm"
                className="h-9"
              />
              <Button type="button" variant="outline" size="sm" className="h-9 shrink-0" onClick={handleQuickFill}>
                Fill
              </Button>
            </div>
          </div>

          <ActionForm
            action={createReminderAction}
            submitLabel="Save reminder"
            pendingLabel="Saving..."
            footerClassName="justify-start"
            onSuccess={handleSaveSuccess}
          >
            <div className="space-y-2">
              <Label htmlFor="reminder-title">What do you want to remember?</Label>
              <Input
                id="reminder-title"
                name="title"
                ref={titleRef}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reminder-date">When?</Label>
              <Input
                id="reminder-date"
                name="remindAt"
                type="datetime-local"
                value={when}
                onChange={(e) => setWhen(e.target.value)}
                required
              />
              {isPast ? (
                <p className="text-[11px] font-medium text-rose-600">
                  Please choose a future date.
                </p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label>What type?</Label>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(typeConfig).map(([key, cfg]) => {
                  const Icon = cfg.icon;
                  const active = type === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setType(key)}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                        active
                          ? "border-yellow-400 bg-yellow-100 text-yellow-800"
                          : "border-slate-200 text-slate-600 hover:bg-muted"
                      )}
                    >
                      <Icon className="h-3 w-3" />
                      {cfg.label}
                    </button>
                  );
                })}
              </div>
              <input type="hidden" name="type" value={type} />
            </div>

            <button
              type="button"
              onClick={() => setMoreOptions((v) => !v)}
              className="text-[11px] font-medium text-primary hover:underline"
            >
              {moreOptions ? "Fewer options" : "More options"}
            </button>

            {moreOptions ? (
              <div className="space-y-2">
                <div className="space-y-2">
                  <Label>Repeat?</Label>
                  <Select name="repeat" value={repeat} onValueChange={setRepeat}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Does not repeat</SelectItem>
                      <SelectItem value="daily">Every day</SelectItem>
                      <SelectItem value="weekly">Every week</SelectItem>
                      <SelectItem value="monthly">Every month</SelectItem>
                      <SelectItem value="yearly">Every year</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Remind me</Label>
                  <Select name="remindBefore" value={remindBefore} onValueChange={setRemindBefore}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {remindBeforeOptions.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="email-reminder" className="text-[11px] font-normal">
                    Remind me by email
                  </Label>
                  <label className="relative inline-flex cursor-pointer items-center">
                    <input
                      type="checkbox"
                      name="emailReminder"
                      id="email-reminder"
                      checked={email}
                      onChange={(e) => setEmail(e.target.checked)}
                      className="peer sr-only"
                    />
                    <span className="h-5 w-9 rounded-full bg-slate-200 transition-colors peer-checked:bg-primary" />
                    <span className="absolute left-0.5 h-4 w-4 rounded-full bg-white transition-transform peer-checked:translate-x-4" />
                  </label>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reminder-notes">Notes</Label>
                  <Textarea
                    id="reminder-notes"
                    name="notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="min-h-[70px]"
                  />
                </div>
              </div>
            ) : (
              <>
                <input type="hidden" name="repeat" value={repeat} />
                <input type="hidden" name="remindBefore" value={remindBefore} />
                <input type="hidden" name="emailReminder" value={email ? "on" : ""} />
                <input type="hidden" name="notes" value={notes} />
              </>
            )}
          </ActionForm>
          {savedMsg ? (
            <p className="mt-2 flex items-center gap-1 text-[11px] font-medium text-emerald-600">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Saved! It is now on your Calendar.
            </p>
          ) : null}
        </CardContent>
      </Card>

      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <ClickableStatCard
            label="Upcoming"
            value={String(upcoming.length)}
            hint="Reminders still waiting"
            icon={BellRing}
            tone="blue"
            active={filter === "upcoming"}
            onClick={() => setFilter(filter === "upcoming" ? "all" : "upcoming")}
          />
          <ClickableStatCard
            label="Overdue"
            value={String(overdue.length)}
            hint="Gentle nudges you missed"
            icon={Clock3}
            tone={overdue.length > 0 ? "rose" : "green"}
            active={filter === "overdue"}
            onClick={() => setFilter(filter === "overdue" ? "all" : "overdue")}
          />
          <ClickableStatCard
            label="Done"
            value={String(completed.length)}
            hint="Reminders you acted on"
            icon={CheckCircle2}
            tone="green"
            active={filter === "completed"}
            onClick={() => setFilter(filter === "completed" ? "all" : "completed")}
          />
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reminders"
            className="h-9 pl-9"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <div className="flex flex-nowrap gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setTypeFilter("all")}
            className={cn(
              "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors",
              typeFilter === "all"
                ? "border-yellow-400 bg-yellow-100 text-yellow-800"
                : "border-slate-200 text-slate-600 hover:bg-muted"
            )}
          >
            All types
          </button>
          {Object.entries(typeConfig).map(([key, cfg]) => {
            const Icon = cfg.icon;
            const active = typeFilter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTypeFilter(active ? "all" : key)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors",
                  active
                    ? "border-yellow-400 bg-yellow-100 text-yellow-800"
                    : "border-slate-200 text-slate-600 hover:bg-muted"
                )}
              >
                <Icon className="h-3 w-3" />
                {cfg.label}
              </button>
            );
          })}
        </div>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>
                {filter === "upcoming"
                  ? "Upcoming reminders"
                  : filter === "overdue"
                    ? "Overdue reminders"
                    : filter === "completed"
                      ? "Completed reminders"
                      : "All reminders"}
              </CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                {filtered.length} reminder{filtered.length === 1 ? "" : "s"}
              </p>
            </div>
            {completed.length > 0 ? (
              <Button variant="ghost" size="sm" className="text-xs" onClick={handleClearCompleted}>
                Clear completed
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            {filtered.length === 0 ? (
              <EmptyState
                icon={BellRing}
                title="Nothing coming up. Add your first reminder."
                description="Type what you want to remember and pick a date."
              />
            ) : (
              <div className="space-y-4">
                {groups.map((g) => {
                  const allItems = filtered.filter((r) => groupOf(r) === g.key);
                  if (allItems.length === 0) return null;
                  const isOverdueGroup = g.key === "overdue";
                  const items = isOverdueGroup && !showAllOverdue ? allItems.slice(0, 3) : allItems;
                  const hiddenCount = allItems.length - items.length;
                  return (
                    <div key={g.key}>
                      {isOverdueGroup ? (
                        <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-600">
                            These need your attention
                          </p>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-6 px-2 text-[10px]"
                            onClick={handleMarkAllOverdue}
                          >
                            Mark all as done
                          </Button>
                        </div>
                      ) : (
                        <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                          {g.label}
                        </p>
                      )}
                      <div className="divide-y">
                        {items.map((r) => {
                          const cfg = typeConfig[r.type] ?? typeConfig.other;
                          const Icon = cfg.icon;
                          const isOverdue = groupOf(r) === "overdue";
                          const isDone = r.completed;
                          return (
                            <div key={r.id} className="flex items-start gap-2 py-3 first:pt-0 last:pb-0">
                              <form
                                action={completeReminderAction}
                                className="pt-0.5"
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  handleComplete(r.id, r.completed);
                                }}
                              >
                                <input type="hidden" name="id" value={r.id} />
                                <button
                                  type="submit"
                                  aria-label={isDone ? `Reopen ${r.title}` : `Complete ${r.title}`}
                                  className="rounded-full p-0.5 focus:outline-none focus:ring-2 focus:ring-ring"
                                >
                                  {isDone ? (
                                    <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                                  ) : (
                                    <span className="block h-5 w-5 rounded-full border-2 border-slate-300 transition-colors hover:border-primary" />
                                  )}
                                </button>
                              </form>

                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  {r.type !== "other" ? (
                                    <span className={cn("inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium", cfg.chip)}>
                                      <Icon className="h-3 w-3" />
                                      {cfg.label}
                                    </span>
                                  ) : null}
                                  <p className={cn("text-sm font-medium text-navy-950", isDone && "line-through")}>
                                    {r.title}
                                  </p>
                                  {r.repeat !== "none" ? (
                                    <Badge variant="muted" className="gap-1 px-1.5 py-0 text-[10px]">
                                      <Repeat2 className="h-2.5 w-2.5" />
                                      Repeats {r.repeat}
                                    </Badge>
                                  ) : null}
                                </div>
                                <p
                                  className={cn(
                                    "mt-1 text-xs",
                                    isOverdue ? "font-medium text-rose-600" : isDone ? "text-green-600" : "text-muted-foreground"
                                  )}
                                >
                                  {friendlyDay(r.remindAt)} at {formatTime(r.remindAt)}
                                  <span className="ml-2 text-[10px] font-medium">
                                    {isDone && r.completedAt
                                      ? `Completed ${friendlyDay(r.completedAt)}`
                                      : relativeTime(r.remindAt)}
                                  </span>
                                </p>
                                {r.notes ? (
                                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{r.notes}</p>
                                ) : null}
                              </div>

                              <a
                                href={googleCalUrl(r)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hidden"
                                title="Add to Google Calendar"
                              >
                                <CalendarDays className="h-3 w-3" />
                                <span>Google Calendar</span>
                              </a>

                              <div className="flex shrink-0 items-center gap-1">
                                {!isDone ? (
                                  <Button
                                    size="sm"
                                    variant="default"
                                    className="h-7 px-2 text-[11px]"
                                    onClick={() => handleComplete(r.id, false)}
                                  >
                                    Done
                                  </Button>
                                ) : null}
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="More actions">
                                      <span className="text-base leading-none">⋯</span>
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem onClick={() => setEditing(r)}>Change date</DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => handleSnooze(r.id, 60)}>
                                      Snooze 1 hour
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => handleSnooze(r.id, 60 * 24)}>
                                      Snooze tomorrow
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => handleSnooze(r.id, 60 * 24 * 7)}>
                                      Snooze next week
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      className="text-rose-600"
                                      onClick={() => handleDelete(r.id)}
                                    >
                                      Delete
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </div>
                          );
                        })}
                        {hiddenCount > 0 ? (
                          <div className="pt-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-[11px]"
                              onClick={() => setShowAllOverdue(true)}
                            >
                              Show {hiddenCount} more
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!editing} onOpenChange={(open) => { if (!open) setEditing(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit reminder</DialogTitle>
          </DialogHeader>
          {editing ? (
            <ActionForm
              action={updateReminderAction}
              submitLabel="Save changes"
              pendingLabel="Saving..."
              footerClassName="justify-start"
              onSuccess={() => setEditing(null)}
            >
              <input type="hidden" name="id" value={editing.id} />
              <div className="space-y-2">
                <Label htmlFor="edit-title">What do you want to remember?</Label>
                <Input id="edit-title" name="title" defaultValue={editing.title} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-when">When?</Label>
                <Input
                  id="edit-when"
                  name="remindAt"
                  type="datetime-local"
                  defaultValue={toDateTimeLocalValue(editing.remindAt)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>What type?</Label>
                <Select name="type" defaultValue={editing.type}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(typeConfig).map(([key, cfg]) => (
                      <SelectItem key={key} value={key}>
                        {cfg.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Repeat?</Label>
                <Select name="repeat" defaultValue={editing.repeat}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Does not repeat</SelectItem>
                    <SelectItem value="daily">Every day</SelectItem>
                    <SelectItem value="weekly">Every week</SelectItem>
                    <SelectItem value="monthly">Every month</SelectItem>
                    <SelectItem value="yearly">Every year</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Remind me</Label>
                <Select name="remindBefore" defaultValue={editing.remindBefore}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {remindBeforeOptions.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  name="emailReminder"
                  id="edit-email-reminder"
                  defaultChecked={editing.emailReminder}
                  className="h-3.5 w-3.5"
                />
                <Label htmlFor="edit-email-reminder" className="text-[11px] font-normal">
                  Remind me by email
                </Label>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-notes">Notes</Label>
                <Textarea
                  id="edit-notes"
                  name="notes"
                  defaultValue={editing.notes ?? ""}
                  className="min-h-[70px]"
                />
              </div>
            </ActionForm>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}