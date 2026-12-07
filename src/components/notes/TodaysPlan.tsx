"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Check,
  Clock3,
  Pencil,
  Plus,
  Settings,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { usePlanNotifications } from "@/hooks/usePlanNotifications";
import { addDays, format } from "date-fns";
import { formatPlanTime, parsePlanInput } from "@/lib/plan-time";
import { cn } from "@/lib/utils";

const SETTINGS_KEY = "daywise_plan_settings";
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function toISTDateInputValue(date: Date): string {
  return format(new Date(date.getTime() + IST_OFFSET_MS), "yyyy-MM-dd");
}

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
  sortOrder: number;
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
  const [planSaved, setPlanSaved] = useState(false);
  const [ready, setReady] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLInputElement>(null);
  const reduced = useReducedMotion();

  const selectedDate = useMemo(() => {
    const base = new Date();
    const target = settings.day === "tomorrow" ? addDays(base, 1) : base;
    return toISTDateInputValue(target);
  }, [settings.day]);

  const todayLabel = useMemo(
    () => format(new Date(), "EEEE, d MMMM"),
    []
  );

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
    const y = new Date(new Date().getTime() - 24 * 60 * 60 * 1000);
    getPlanItemsAction(toISTDateInputValue(y)).then((data) => {
      if (active) setYesterdayItems((data as PlanItem[]).filter((i) => !i.done));
    });
    return () => {
      active = false;
    };
  }, [selectedDate, ready]);

  usePlanNotifications(items, settings.notify && ready);

  const sorted = useMemo(() => {
    const withTime = items.filter((i) => i.time).sort((a, b) => a.time.localeCompare(b.time));
    const noTime = items.filter((i) => !i.time).sort((a, b) => a.sortOrder - b.sortOrder);
    return [...withTime, ...noTime];
  }, [items]);

  const doneCount = sorted.filter((i) => i.done).length;
  const allDone = sorted.length > 0 && doneCount === sorted.length;

  const nextId = useMemo(() => {
    const now = new Date();
    const upcoming = sorted.find(
      (item) => !item.done && new Date(`${item.date}T${item.time}:00`) >= now
    );
    return upcoming?.id ?? null;
  }, [sorted]);

  const activeItems = sorted.filter((item) => !item.done);
  const doneItems = sorted.filter((item) => item.done);
  const visible = activeItems;

  const handleAdd = async () => {
    if (!text.trim()) {
      inputRef.current?.focus();
      return;
    }
    const parsed = parsePlanInput(text);
    const formData = new FormData();
    formData.set("text", parsed ? text : text);
    formData.set("date", selectedDate);
    formData.set("format", settings.format);
    if (!parsed && timeRef.current?.value) {
      formData.set("text", `${timeRef.current.value} ${text}`);
    }
    setText("");
    if (timeRef.current) timeRef.current.value = "";
    await createPlanItemAction(formData);
    const data = await getPlanItemsAction(selectedDate);
    setItems(data as PlanItem[]);
    inputRef.current?.focus();
    setPlanSaved(true);
    setTimeout(() => setPlanSaved(false), 3000);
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
    const ordered = [...activeItems];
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
    if (!window.confirm("Clear all done tasks?")) return;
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
    setEditText(item.time ? `${formatPlanTime(item.time, settings.format)} ${item.title}` : item.title);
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
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="relative"
    >
      <div className="relative rounded-2xl border border-yellow-200 bg-white shadow-card overflow-hidden">
        {/* Paper texture overlay */}
        <div className="pointer-events-none absolute inset-0 opacity-[0.025] bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MDAiIGhlaWdodD0iNDAwIj48ZmlsdGVyIGlkPSJub2lzZSIgeD0iMCIgeT0iMCI+PGZlVHVyYnVsZW5jZSBiYXNlRnJlcXVlbmN5PSIwLjkiIG51bU9jdGF2ZXM9IjE1IiBzdGl0Y2hUaWxlcz0ic3RpdGNoIi8+PGZlQ29sb3JNYXRyaXggdHlwZT0ic2F0dXJhdGUiIHZhbHVlcz0iMCIvPjwvZmlsdGVyPjxyZWN0IHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiIGZpbHRlcj0idXJsKCNub2lzZSkiLz48L3N2Zz4=')]" />

        {/* Binder clips at top */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 flex gap-8 pt-2 pointer-events-none z-10">
          {[1, 2].map((i) => (
            <div key={i} className="relative">
              <div className="w-8 h-2.5 rounded-t-[4px] bg-gradient-to-b from-slate-200 via-slate-100 to-slate-300 border border-slate-300 shadow-[0_2px_4px_rgba(0,0,0,0.15)]" />
              <div className="absolute left-1/2 -translate-x-1/2 top-[2px] w-1.5 h-1.5 rounded-full bg-slate-400/60" />
            </div>
          ))}
        </div>

        {/* Punched holes on left edge */}
        <div className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 flex flex-col items-center gap-8 py-12 z-10">
          {[1, 2, 3].map((i) => (
            <div key={i} className="relative w-3 h-3">
              <div className="w-3 h-3 rounded-full bg-slate-200 border border-slate-300 shadow-inner" />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white/80" />
            </div>
          ))}
        </div>

        <div className="p-5 pl-14 relative z-5">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-navy-950">Today, {todayLabel}</h2>
              <p className="text-xs text-muted-foreground">A simple checklist for today.</p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setShowSettings((s) => !s)}
              aria-label="Settings"
            >
              <Settings className="h-4 w-4" />
            </Button>
          </div>

          <div className="mb-3 space-y-1">
            <Label htmlFor="plan-add" className="text-[11px]">
              Write what you want to do today
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id="plan-add"
                ref={inputRef}
                autoFocus
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAdd();
                  }
                }}
                className="h-9 bg-white/70 flex-1"
              />
              <Button
                type="button"
                variant={showTimePicker ? "default" : "outline"}
                size="icon"
                className="h-9 w-9 shrink-0"
                onClick={() => setShowTimePicker(!showTimePicker)}
                aria-label="Pick a time"
              >
                <Clock3 className="h-4 w-4" />
              </Button>
              {showTimePicker && (
                <input
                  ref={timeRef}
                  type="time"
                  className="h-9 bg-white/70 border border-input rounded-md px-3 text-sm w-24"
                  onBlur={() => setShowTimePicker(false)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAdd();
                    }
                  }}
                />
              )}
              <Button size="icon" className="h-9 w-9 shrink-0 bg-yellow-500 hover:bg-yellow-600 text-white" onClick={handleAdd} aria-label="Add">
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            {planSaved ? (
              <p className="text-[11px] font-medium text-emerald-600">Saved!</p>
            ) : null}
          </div>

          {sorted.length > 0 ? (
            <div className="mb-3 space-y-1">
              <p className={cn("text-[11px] font-medium", allDone ? "text-emerald-600" : "text-muted-foreground")}>
                {allDone ? "All done for today. Well done!" : `${doneCount} of ${sorted.length} done`}
              </p>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-yellow-100">
                <div
                  className="h-full rounded-full bg-yellow-400 transition-all"
                  style={{ width: `${(doneCount / sorted.length) * 100}%` }}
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
                className="mb-3 space-y-2 rounded-xl border bg-white/60 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-[11px]">Time format</Label>
                  <Select value={settings.format} onValueChange={(v) => updateSettings({ format: v as "12h" | "24h" })}>
                    <SelectTrigger className="h-7 w-[100px] text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="12h">12h</SelectItem>
                      <SelectItem value="24h">24h</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <label className="flex items-center gap-2 text-[11px]">
                  <input type="checkbox" checked={settings.notify} onChange={(e) => updateSettings({ notify: e.target.checked })} className="h-3.5 w-3.5" />
                  Notify 10 min before and at time
                </label>
                <label className="flex items-center gap-2 text-[11px]">
                  <input type="checkbox" checked={settings.hideCompleted} onChange={(e) => updateSettings({ hideCompleted: e.target.checked })} className="h-3.5 w-3.5" />
                  Hide completed
                </label>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {yesterdayItems.length > 0 ? (
            <div className="mb-3 space-y-1.5 rounded-xl border border-amber-200 bg-amber-50/60 p-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-700">From yesterday</p>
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
            <div className="mb-2 flex justify-end">
              <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={handleClearDone}>
                Clear done
              </Button>
            </div>
          ) : null}

          {visible.length === 0 && doneItems.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              Your day is empty. Write your first task above.
            </p>
          ) : (
            <div
              className="space-y-0.5"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(transparent, transparent 31px, rgba(0,0,0,0.05) 32px)"
              }}
            >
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
                        "flex items-center gap-2 rounded-lg px-1.5 py-1.5",
                        isNext && "bg-yellow-50",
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
                            className="h-7 flex-1 bg-white/70 text-xs"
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
                          <span className={cn("min-w-0 flex-1 truncate text-sm", item.done && "line-through")}>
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
                          <ConfirmDelete
                            action={deletePlanItemAction}
                            id={item.id}
                            title="Delete this task?"
                            description="The task will be removed."
                          />
                        </>
                      )}
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}

          {!settings.hideCompleted && doneItems.length > 0 ? (
            <div className="mt-3 space-y-1 border-t border-yellow-200 pt-2">
              <p className="px-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-600">
                Done
              </p>
              {doneItems.map((item) => (
                <div key={item.id} className="flex items-center gap-2 rounded-lg px-1.5 py-1 opacity-70">
                  <button
                    type="button"
                    onClick={() => handleToggle(item.id)}
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-emerald-300 bg-emerald-50 focus:outline-none focus:ring-2 focus:ring-ring"
                    aria-label="Mark not done"
                  >
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  </button>
                  <span className="min-w-0 flex-1 truncate text-sm line-through">{item.title}</span>
                  <ConfirmDelete
                    action={deletePlanItemAction}
                    id={item.id}
                    title="Delete this task?"
                    description="The task will be removed."
                  />
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </motion.div>
  );
}