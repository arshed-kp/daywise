"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  CalendarDays,
  Check,
  Pencil,
  Plus,
  Settings,
  Trash2,
  X
} from "lucide-react";
import {
  clearDonePlanItemsAction,
  createPlanItemAction,
  deletePlanItemAction,
  getPlanItemsAction,
  movePlanItemToDateAction,
  reorderPlanItemsAction,
  togglePlanItemAction,
  updatePlanItemAction
} from "@/actions/plan";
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
import { usePlanNotifications } from "@/hooks/usePlanNotifications";
import { addDays, format } from "date-fns";
import { formatPlanTime, parsePlanInput } from "@/lib/plan-time";
import { cn } from "@/lib/utils";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function toISTDateInputValue(date: Date): string {
  return format(new Date(date.getTime() + IST_OFFSET_MS), "yyyy-MM-dd");
}

const SETTINGS_KEY = "daywise_plan_settings";

type PlanSettings = {
  format: "12h" | "24h";
  notify: boolean;
  hideCompleted: boolean;
  day: "today" | "tomorrow";
};

const defaultSettings: PlanSettings = {
  format: "12h",
  notify: true,
  hideCompleted: false,
  day: "today"
};

type PlanItem = {
  id: string;
  userId: string;
  date: string;
  time: string;
  title: string;
  done: boolean;
  inboxId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

function loadSettings(): PlanSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaultSettings;
    return { ...defaultSettings, ...JSON.parse(raw) };
  } catch {
    return defaultSettings;
  }
}

function saveSettings(settings: PlanSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function TodaysPlan() {
  const [settings, setSettings] = useState<PlanSettings>(defaultSettings);
  const [items, setItems] = useState<PlanItem[]>([]);
  const [yesterdayItems, setYesterdayItems] = useState<PlanItem[]>([]);
  const [text, setText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [ready, setReady] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const reduced = useReducedMotion();

  const selectedDate = useMemo(() => {
    const base = new Date();
    const target = settings.day === "tomorrow" ? addDays(base, 1) : base;
    return toISTDateInputValue(target);
  }, [settings.day]);

  useEffect(() => {
    setSettings(loadSettings());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    getPlanItemsAction(selectedDate).then((data) => {
      if (active) setItems(data as PlanItem[]);
    });
    const base = new Date();
    const y = new Date(base.getTime() - 24 * 60 * 60 * 1000);
    const yesterday = toISTDateInputValue(y);
    getPlanItemsAction(yesterday).then((data) => {
      if (active) setYesterdayItems((data as PlanItem[]).filter((i) => !i.done));
    });
    return () => {
      active = false;
    };
  }, [selectedDate, ready]);

  usePlanNotifications(items, settings.notify && ready);

  const sorted = useMemo(
    () => [...items].sort((a, b) => a.time.localeCompare(b.time)),
    [items]
  );

  const nextId = useMemo(() => {
    const now = new Date();
    const upcoming = sorted.find(
      (item) => !item.done && new Date(`${item.date}T${item.time}:00`) >= now
    );
    return upcoming?.id ?? null;
  }, [sorted]);

  const visible = settings.hideCompleted
    ? sorted.filter((item) => !item.done)
    : sorted;

  const handleAdd = async () => {
    const parsed = parsePlanInput(text);
    if (!parsed) {
      inputRef.current?.focus();
      return;
    }
    setText("");
    const formData = new FormData();
    formData.set("text", text);
    formData.set("date", selectedDate);
    formData.set("format", settings.format);
    await createPlanItemAction(formData);
    const data = await getPlanItemsAction(selectedDate);
    setItems(data as PlanItem[]);
    inputRef.current?.focus();
  };

  const handleToggle = async (id: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item))
    );
    const formData = new FormData();
    formData.set("id", id);
    await togglePlanItemAction(formData);
    const data = await getPlanItemsAction(selectedDate);
    setItems(data as PlanItem[]);
  };

  const handleDelete = async (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    const formData = new FormData();
    formData.set("id", id);
    await deletePlanItemAction(formData);
  };

  const handleDrop = async (targetId: string) => {
    if (!dragId || dragId === targetId) {
      setDragId(null);
      return;
    }
    const ordered = [...sorted];
    const fromIdx = ordered.findIndex((i) => i.id === dragId);
    const toIdx = ordered.findIndex((i) => i.id === targetId);
    if (fromIdx < 0 || toIdx < 0) {
      setDragId(null);
      return;
    }
    const [moved] = ordered.splice(fromIdx, 1);
    ordered.splice(toIdx, 0, moved);
    setItems(ordered);
    setDragId(null);
    const formData = new FormData();
    formData.set("order", JSON.stringify(ordered.map((i) => i.id)));
    await reorderPlanItemsAction(formData);
  };

  const handleClearDone = async () => {
    const formData = new FormData();
    formData.set("date", selectedDate);
    await clearDonePlanItemsAction(formData);
    setItems((prev) => prev.filter((i) => !i.done));
  };

  const handleMoveToToday = async (id: string) => {
    const formData = new FormData();
    formData.set("id", id);
    formData.set("date", selectedDate);
    await movePlanItemToDateAction(formData);
    setYesterdayItems((prev) => prev.filter((i) => i.id !== id));
    const data = await getPlanItemsAction(selectedDate);
    setItems(data as PlanItem[]);
  };

  const startEdit = (item: PlanItem) => {
    setEditingId(item.id);
    setEditText(`${formatPlanTime(item.time, settings.format)} ${item.title}`);
  };

  const saveEdit = async (id: string) => {
    const formData = new FormData();
    formData.set("id", id);
    formData.set("text", editText);
    formData.set("format", settings.format);
    await updatePlanItemAction(formData);
    setEditingId(null);
    const data = await getPlanItemsAction(selectedDate);
    setItems(data as PlanItem[]);
  };

  const updateSettings = (patch: Partial<PlanSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  };

  return (
    <Card className="h-fit">
      <CardHeader className="flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-yellow-600" />
            Today&apos;s plan
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Type “10 am meeting”, “12:30 result” or “3pm coffee”.
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => setShowSettings((s) => !s)}
          aria-label="Plan settings"
        >
          <Settings className="h-4 w-4" />
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2">
          <Input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder="10 am meeting"
            className="h-9"
          />
          <Button size="icon" className="h-9 w-9 shrink-0" onClick={handleAdd} aria-label="Add">
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        {sorted.length > 0 ? (
          <div className="space-y-1">
            <p className="text-[11px] font-medium text-muted-foreground">
              {sorted.filter((i) => i.done).length} of {sorted.length} done
            </p>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-yellow-400 transition-all"
                style={{ width: `${(sorted.filter((i) => i.done).length / sorted.length) * 100}%` }}
              />
            </div>
          </div>
        ) : null}

        <AnimatePresence initial={false}>
          {showSettings ? (
            <motion.div
              initial={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
              animate={reduced ? { opacity: 1 } : { opacity: 1, height: "auto" }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
              className="space-y-2 rounded-xl border bg-muted/30 p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <Label className="text-[11px]">Time format</Label>
                <Select
                  value={settings.format}
                  onValueChange={(v) => updateSettings({ format: v as "12h" | "24h" })}
                >
                  <SelectTrigger className="h-7 w-[100px] text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="12h">12h</SelectItem>
                    <SelectItem value="24h">24h</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between gap-2">
                <Label className="text-[11px]">Day</Label>
                <Select
                  value={settings.day}
                  onValueChange={(v) => updateSettings({ day: v as "today" | "tomorrow" })}
                >
                  <SelectTrigger className="h-7 w-[100px] text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="today">Today</SelectItem>
                    <SelectItem value="tomorrow">Tomorrow</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <label className="flex items-center gap-2 text-[11px]">
                <input
                  type="checkbox"
                  checked={settings.notify}
                  onChange={(e) => updateSettings({ notify: e.target.checked })}
                  className="h-3.5 w-3.5"
                />
                Notify 10 min before and at time
              </label>
              <label className="flex items-center gap-2 text-[11px]">
                <input
                  type="checkbox"
                  checked={settings.hideCompleted}
                  onChange={(e) => updateSettings({ hideCompleted: e.target.checked })}
                  className="h-3.5 w-3.5"
                />
                Hide completed
              </label>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {yesterdayItems.length > 0 ? (
          <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50/50 p-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-700">
              From yesterday
            </p>
            {yesterdayItems.map((item) => (
              <div key={item.id} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-xs text-slate-600">{item.title}</span>
                <Button size="sm" variant="outline" className="h-6 px-2 text-[10px]" onClick={() => handleMoveToToday(item.id)}>
                  Move to today
                </Button>
                <Button size="sm" variant="ghost" className="h-6 px-2 text-[10px] text-rose-600" onClick={() => handleDelete(item.id)}>
                  Remove
                </Button>
              </div>
            ))}
          </div>
        ) : null}

        {sorted.some((i) => i.done) ? (
          <div className="flex justify-end">
            <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={handleClearDone}>
              Clear done
            </Button>
          </div>
        ) : null}

        {visible.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            Nothing planned. Add an item above.
          </p>
        ) : (
          <div className="space-y-1.5">
            <AnimatePresence initial={false}>
              {visible.map((item) => {
                const isNext = item.id === nextId;
                return (
                  <motion.div
                    key={item.id}
                    layout
                    draggable
                    onDragStart={() => setDragId(item.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDrop(item.id)}
                    initial={reduced ? { opacity: 0 } : { opacity: 0, x: -12 }}
                    animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, x: 12 }}
                    transition={{ duration: 0.18 }}
                    className={cn(
                      "flex items-center gap-2 rounded-xl border px-2.5 py-2",
                      isNext && "border-yellow-300 bg-yellow-50/60",
                      item.done && "opacity-60"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggle(item.id)}
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-slate-300 focus:outline-none focus:ring-2 focus:ring-ring"
                      aria-label={item.done ? "Mark not done" : "Mark done"}
                    >
                      {item.done ? (
                        <motion.span
                          initial={reduced ? false : { scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ type: "spring", stiffness: 500, damping: 15 }}
                        >
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        </motion.span>
                      ) : null}
                    </button>

                    {editingId === item.id ? (
                      <>
                        <Input
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") saveEdit(item.id);
                            if (e.key === "Escape") setEditingId(null);
                          }}
                          className="h-7 flex-1 text-xs"
                          autoFocus
                        />
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => saveEdit(item.id)}>
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditingId(null)}>
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    ) : (
                      <>
                        <span className="w-[70px] shrink-0 text-[11px] font-medium text-yellow-700">
                          {formatPlanTime(item.time, settings.format)}
                        </span>
                        <span
                          className={cn(
                            "min-w-0 flex-1 truncate text-sm",
                            item.done && "line-through"
                          )}
                        >
                          {item.title}
                        </span>
                        {isNext ? (
                          <span className="rounded-full bg-yellow-200 px-1.5 py-0.5 text-[9px] font-semibold text-yellow-800">
                            Next
                          </span>
                        ) : null}
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => startEdit(item)} aria-label="Edit">
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-rose-600" onClick={() => handleDelete(item.id)} aria-label="Delete">
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </CardContent>
    </Card>
  );
}