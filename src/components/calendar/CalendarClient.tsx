"use client";

import { useEffect, useState } from "react";
import { addMonths, endOfMonth, endOfWeek, format, isSameMonth, isToday, startOfMonth, startOfWeek } from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, MapPin, Plus, Star, X, BellRing, Pencil, StickyNote } from "lucide-react";
import { createEventAction, deleteEventAction, updateEventAction } from "@/actions/events";
import { updateReminderAction } from "@/actions/reminders";
import { updateNoteAction } from "@/actions/notes";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatTime, toDateTimeLocalValue } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { AnimatePresence, motion } from "framer-motion";

const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const colorDot: Record<string, string> = {
  blue: "bg-blue-500",
  navy: "bg-navy-700",
  green: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500"
};

interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date | null;
  allDay: boolean;
  location: string | null;
  color: string;
  description: string | null;
}

interface CalendarReminder {
  id: string;
  title: string;
  remindAt: Date;
  repeat: string;
  type: string;
  remindBefore: string;
  emailReminder: boolean;
  completed: boolean;
  completedAt: Date | null;
  notes: string | null;
}

interface CalendarNote {
  id: string;
  title: string;
  content: string;
  pinned: boolean;
  noteDate: string | null;
  noteTime: string | null;
  type: string;
}

interface CalendarClientProps {
  initialMonthStart: Date;
  initialEvents: CalendarEvent[];
  upcomingEvents: CalendarEvent[];
  initialReminders: CalendarReminder[];
  initialNotes: CalendarNote[];
  alertDays?: string[];
}

export function CalendarClient({ initialMonthStart, initialEvents, upcomingEvents, initialReminders, initialNotes, alertDays = [] }: CalendarClientProps) {
  const [monthStart, setMonthStart] = useState(initialMonthStart);
  const [events] = useState(initialEvents);
  const [upcoming] = useState(upcomingEvents);
  const [reminders] = useState(initialReminders);
  const [notes] = useState(initialNotes);
  const [editingNote, setEditingNote] = useState<CalendarNote | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [detailDate, setDetailDate] = useState<Date | null>(null);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [editingReminder, setEditingReminder] = useState<CalendarReminder | null>(null);
  const [starMenuId, setStarMenuId] = useState<string | null>(null);
  const [starredIds, setStarredIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    try {
      const raw = localStorage.getItem("daywise_starred_events");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setStarredIds(new Set(parsed));
      }
    } catch {
      // ignore
    }
  }, []);

  const toggleStar = (id: string) => {
    setStarredIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem("daywise_starred_events", JSON.stringify(Array.from(next)));
      } catch {
        // ignore
      }
      return next;
    });
    setStarMenuId(null);
  };

  const monthEnd = endOfMonth(monthStart);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const days = Array.from({ length: Math.ceil((gridEnd.getTime() - gridStart.getTime()) / (1000 * 60 * 60 * 24)) + 1 }, (_, i) =>
    new Date(gridStart.getTime() + i * 24 * 60 * 60 * 1000)
  );

  const eventsByDay = new Map<string, CalendarEvent[]>();
  for (const event of events) {
    const key = format(event.start, "yyyy-MM-dd");
    const list = eventsByDay.get(key) ?? [];
    list.push(event);
    eventsByDay.set(key, list);
  }

  const remindersByDay = new Map<string, CalendarReminder[]>();
  for (const reminder of reminders) {
    const key = format(reminder.remindAt, "yyyy-MM-dd");
    const list = remindersByDay.get(key) ?? [];
    list.push(reminder);
    remindersByDay.set(key, list);
  }

  const notesByDay = new Map<string, CalendarNote[]>();
  for (const note of notes) {
    if (!note.noteDate) continue;
    const list = notesByDay.get(note.noteDate) ?? [];
    list.push(note);
    notesByDay.set(note.noteDate, list);
  }

  const handleDayClick = (day: Date) => {
    const key = format(day, "yyyy-MM-dd");
    const dayEvents = eventsByDay.get(key) ?? [];
    const dayReminders = remindersByDay.get(key) ?? [];
    const dayNotes = notesByDay.get(key) ?? [];
    if (dayEvents.length > 0 || dayReminders.length > 0 || dayNotes.length > 0) {
      setDetailDate(day);
      setEditingEvent(null);
      setStarMenuId(null);
      return;
    }
    setSelectedDate(day);
    setShowForm(true);
  };

  const handleMonthChange = (newMonthStart: Date) => {
    setMonthStart(newMonthStart);
    setShowForm(false);
    setSelectedDate(null);
  };

const defaultDate = selectedDate
    ? format(selectedDate, "yyyy-MM-dd")
    : format(new Date(), "yyyy-MM-dd");

  const defaultStartTime = "09:00";

  const [showTimeInputs, setShowTimeInputs] = useState(false);

  const handleFormSuccess = () => {
    setShowForm(false);
    setSelectedDate(null);
    setShowTimeInputs(false);
  };

  const getReminderStatus = (reminder: CalendarReminder) => {
    if (reminder.completed) return "completed";
    return reminder.remindAt < new Date() ? "overdue" : "upcoming";
  };

  const getReminderChipStyle = (reminder: CalendarReminder) => {
    const status = getReminderStatus(reminder);
    if (status === "completed") return "bg-green-100 text-green-700 line-through";
    if (status === "overdue") return "bg-rose-100 text-rose-700";
    return "bg-yellow-100 text-yellow-700";
  };

  return (
    <div className="page-shell">
      <div className="mb-5">
        <h1 className="text-2xl font-semibold text-navy-950">Calendar</h1>
        <p className="mt-1 text-sm text-muted-foreground">Events, appointments and the dates you want to remember.</p>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_370px]">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 border-b">
            <div>
              <CardTitle className="text-xl">{format(monthStart, "MMMM yyyy")}</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                {events.length} event{events.length === 1 ? "" : "s"} in this view
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="icon" onClick={() => handleMonthChange(addMonths(monthStart, -1))} aria-label="Previous month">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={() => handleMonthChange(startOfMonth(new Date()))}>
                Today
              </Button>
              <Button variant="outline" size="icon" onClick={() => handleMonthChange(addMonths(monthStart, 1))} aria-label="Next month">
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="grid grid-cols-7 border-b bg-muted/30">
              {weekDays.map((day) => (
                <div
                  key={day}
                  className="px-2 py-2 text-center text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {days.map((day) => {
                const dayEvents = eventsByDay.get(format(day, "yyyy-MM-dd")) ?? [];
                const dayReminders = remindersByDay.get(format(day, "yyyy-MM-dd")) ?? [];
                const sameMonth = isSameMonth(day, monthStart);
                const today = isToday(day);
                const isSelected = selectedDate && format(day, "yyyy-MM-dd") === format(selectedDate, "yyyy-MM-dd");
                return (
                  <div
                    key={day.toISOString()}
                    className={cn(
                      "min-h-[78px] border-b border-r p-1.5 sm:min-h-[102px] sm:p-2 cursor-pointer transition-colors",
                      !sameMonth && "bg-muted/25 text-muted-foreground",
                      today && "bg-blue-50/60",
                      isSelected && "bg-yellow-100 ring-2 ring-yellow-400"
                    )}
                    onClick={() => handleDayClick(day)}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          "flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium",
                          today ? "bg-primary text-primary-foreground" : isSelected ? "bg-yellow-500 text-white" : "text-slate-600"
                        )}
                      >
                        {format(day, "d")}
                      </span>
                      {dayEvents.length > 0 ? (
                        <span className="text-[9px] text-muted-foreground sm:hidden">
                          {dayEvents.length}
                        </span>
                      ) : null}
                      {alertDays.includes(format(day, "yyyy-MM-dd")) ? (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-rose-500"
                          title="Has inbox alerts"
                        />
                      ) : null}
                    </div>
                    <div className="mt-1 space-y-1 flex-1 min-h-0">
                      {dayEvents.slice(0, 2).map((event) => (
                        <div
                          key={event.id}
                          className="flex items-center gap-1 overflow-hidden rounded bg-card px-1 py-0.5 text-[10px] sm:px-1.5"
                          title={event.title}
                        >
                          <span
                            className={cn(
                              "h-1.5 w-1.5 shrink-0 rounded-full",
                              colorDot[event.color] ?? colorDot.blue
                            )}
                          />
                          {starredIds.has(event.id) ? (
                            <Star className="h-2.5 w-2.5 shrink-0 fill-yellow-400 text-yellow-500" />
                          ) : null}
                          <span className="hidden truncate text-slate-600 sm:inline">
                            {event.title}
                          </span>
                        </div>
                      ))}
                      {dayEvents.length > 2 ? (
                        <p className="pl-1 text-[9px] text-muted-foreground">
                          +{dayEvents.length - 2} more
                        </p>
                      ) : null}

                      {dayReminders.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {dayReminders.slice(0, 2).map((reminder) => (
                            <span
                              key={reminder.id}
                              className={cn(
                                "inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-medium rounded-full cursor-pointer transition-colors hover:opacity-80",
                                getReminderChipStyle(reminder)
                              )}
                              title={reminder.title}
                            >
                              <BellRing className="h-2.5 w-2.5" />
                              {reminder.title.length > 12 ? reminder.title.slice(0, 12) + "…" : reminder.title}
                            </span>
                          ))}
                          {dayReminders.length > 2 && (
                            <span className="inline-flex items-center px-1.5 py-0.5 text-[9px] font-medium rounded-full bg-muted text-muted-foreground">
                              +{dayReminders.length - 2} more
                            </span>
                          )}
                        </div>
                      )}

                      {(notesByDay.get(format(day, "yyyy-MM-dd")) ?? []).length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {(notesByDay.get(format(day, "yyyy-MM-dd")) ?? []).slice(0, 2).map((note) => (
                            <span
                              key={note.id}
                              className="inline-flex items-center gap-1 rounded-full bg-yellow-100 px-1.5 py-0.5 text-[9px] font-medium text-yellow-700"
                              title={note.title}
                            >
                              <StickyNote className="h-2.5 w-2.5" />
                              {note.title.length > 12 ? note.title.slice(0, 12) + "…" : note.title}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-5">
          {showForm && (
            <Card className="animate-in slide-in-from-right duration-200">
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Plus className="h-4 w-4 text-blue-600" />
                    New event
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Add appointments, plans and dates that belong on a calendar.
                  </p>
                </div>
                <Button variant="ghost" size="icon" onClick={() => { setShowForm(false); setSelectedDate(null); setShowTimeInputs(false); }} aria-label="Close form">
                  <X className="h-4 w-4" />
                </Button>
              </CardHeader>
              <CardContent>
                <ActionForm
                  action={createEventAction}
                  submitLabel="Add event"
                  pendingLabel="Adding..."
                  footerClassName="justify-start gap-2"
                  onSuccess={handleFormSuccess}
                >
                  <div className="space-y-2">
                    <Label htmlFor="event-title">Event</Label>
                    <Input id="event-title" name="title" placeholder="Dentist appointment" required className="text-lg" />
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-2">
                      <Label htmlFor="event-date">Date</Label>
                      <Input
                        id="event-date"
                        name="date"
                        type="date"
                        defaultValue={defaultDate}
                        required
                      />
                      <p className="text-[11px] text-muted-foreground">Required. Pick the date for this event.</p>
                    </div>

                    <Button
                      type="button"
                      variant={showTimeInputs ? "default" : "outline"}
                      size="sm"
                      className="gap-1.5"
                      onClick={() => setShowTimeInputs(!showTimeInputs)}
                    >
                      <Clock3 className="h-3.5 w-3.5" />
                      {showTimeInputs ? "Hide time" : "Add time"}
                    </Button>

                    <AnimatePresence>
                      {showTimeInputs && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          className="space-y-2 grid gap-4 sm:grid-cols-2"
                        >
                          <div className="space-y-2">
                            <Label htmlFor="event-start-time">Start time</Label>
                            <Input
                              id="event-start-time"
                              name="startTime"
                              type="time"
                              defaultValue={defaultStartTime}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="event-end-time">End time</Label>
                            <Input
                              id="event-end-time"
                              name="endTime"
                              type="time"
                            />
                          </div>
                          <div className="space-y-2 sm:col-span-2">
                            <Label htmlFor="event-end-date">End date (optional)</Label>
                            <Input
                              id="event-end-date"
                              name="endDate"
                              type="date"
                              placeholder="Different end date for multi-day events"
                            />
                            <p className="text-[11px] text-muted-foreground">Optional. Leave blank for same-day event.</p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <div className="flex items-center gap-2">
                      <Checkbox id="event-allday" name="allDay" />
                      <Label htmlFor="event-allday">All day</Label>
                      <span className="text-[11px] text-muted-foreground">Creates a date-only event (no time).</span>
                    </div>
                  </div>

                  <details className="group mt-2 border-t pt-3">
                    <summary className="flex items-center gap-2 cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground select-none">
                      <ChevronRight className="h-4 w-4 shrink-0 transition-transform group-open:rotate-90" />
                      Optional details
                    </summary>
                    <div className="mt-3 space-y-3 animate-in slide-in-from-top-2 duration-150">
                      <div className="space-y-2">
                        <Label htmlFor="event-location">Location</Label>
                        <Input id="event-location" name="location" placeholder="Optional" />
                      </div>
                      <div className="space-y-2">
                        <Label>Colour</Label>
                        <Select name="color" defaultValue="blue">
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="blue">Blue</SelectItem>
                            <SelectItem value="navy">Navy</SelectItem>
                            <SelectItem value="green">Green</SelectItem>
                            <SelectItem value="amber">Amber</SelectItem>
                            <SelectItem value="rose">Rose</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="event-description">Details</Label>
                        <Textarea
                          id="event-description"
                          name="description"
                          placeholder="Optional notes"
                          className="min-h-[70px]"
                        />
                      </div>
                    </div>
                  </details>

                  <div className="flex items-center justify-end gap-2 border-t pt-4 mt-4">
                    <Button type="submit" className="w-full sm:w-auto">
                      <Plus className="h-4 w-4 mr-2" />
                      Add event
                    </Button>
                  </div>
                </ActionForm>
              </CardContent>
            </Card>
          )}

          {!showForm && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Plus className="h-4 w-4 text-blue-600" />
                  New event
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Click a date on the calendar to add an event.
                </p>
              </CardHeader>
              <CardContent className="py-4 text-center">
                <Button variant="outline" className="w-full" onClick={() => { setSelectedDate(new Date()); setShowForm(true); }}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add event for today
                </Button>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Coming up</CardTitle>
              <p className="text-xs text-muted-foreground">The next scheduled events.</p>
            </CardHeader>
            <CardContent>
              {upcoming.length === 0 ? (
                <EmptyState
                  icon={CalendarDays}
                  title="No upcoming events"
                  description="Add an event when something belongs on the calendar."
                />
              ) : (
                <div className="space-y-3">
                  {upcoming.map((event) => (
                    <div key={event.id} className="flex items-start gap-3 rounded-xl border p-3">
                      <div className="flex w-11 shrink-0 flex-col items-center rounded-lg bg-blue-50 px-2 py-1.5 text-blue-800">
                        <span className="text-[10px] font-semibold uppercase">
                          {format(event.start, "MMM")}
                        </span>
                        <span className="text-base font-semibold leading-none">
                          {format(event.start, "d")}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-navy-950">
                          {event.title}
                        </p>
                        <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                          <p className="flex items-center gap-1">
                            <Clock3 className="h-3 w-3" />
                            {event.allDay ? "All day" : format(event.start, "HH:mm")}
                          </p>
                          {event.location ? (
                            <p className="flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              <span className="truncate">{event.location}</span>
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <ConfirmDelete
                        action={deleteEventAction}
                        id={event.id}
                        title="Delete this event?"
                        description="The event will be removed from your calendar."
                      />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={!!detailDate} onOpenChange={(open) => { if (!open) { setDetailDate(null); setEditingEvent(null); setStarMenuId(null); } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {detailDate ? format(detailDate, "EEEE, d MMMM yyyy") : ""}
            </DialogTitle>
          </DialogHeader>

          {editingEvent ? (
            <ActionForm
              action={updateEventAction}
              submitLabel="Save changes"
              pendingLabel="Saving..."
              footerClassName="justify-start gap-2"
              onSuccess={() => { setEditingEvent(null); }}
            >
              <input type="hidden" name="id" value={editingEvent.id} />
              <input type="hidden" name="date" value={format(editingEvent.start, "yyyy-MM-dd")} />
              <input type="hidden" name="endDate" value={editingEvent.end && !editingEvent.allDay && format(editingEvent.end, "yyyy-MM-dd") !== format(editingEvent.start, "yyyy-MM-dd") ? format(editingEvent.end, "yyyy-MM-dd") : ""} />
              <input type="hidden" name="startTime" value={editingEvent.allDay ? "" : format(editingEvent.start, "HH:mm")} />
              <input type="hidden" name="endTime" value={editingEvent.end && !editingEvent.allDay ? format(editingEvent.end, "HH:mm") : ""} />
              <div className="space-y-2">
                <Label htmlFor="edit-event-title">Event</Label>
                <Input id="edit-event-title" name="title" defaultValue={editingEvent.title} required className="text-lg" />
              </div>

              <div className="space-y-3">
                <div className="space-y-2">
                  <Label htmlFor="edit-event-date">Date</Label>
                  <Input
                    id="edit-event-date"
                    name="date"
                    type="date"
                    defaultValue={format(editingEvent.start, "yyyy-MM-dd")}
                    required
                  />
                  <p className="text-[11px] text-muted-foreground">Required. Pick the date for this event.</p>
                </div>

                <div className="space-y-2 grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="edit-event-start-time">Start time</Label>
                    <Input
                      id="edit-event-start-time"
                      name="startTime"
                      type="time"
                      defaultValue={editingEvent.allDay ? "" : format(editingEvent.start, "HH:mm")}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-event-end-time">End time</Label>
                    <Input
                      id="edit-event-end-time"
                      name="endTime"
                      type="time"
                      defaultValue={editingEvent.end && !editingEvent.allDay ? format(editingEvent.end, "HH:mm") : ""}
                    />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="edit-event-end-date">End date (optional)</Label>
                    <Input
                      id="edit-event-end-date"
                      name="endDate"
                      type="date"
                      defaultValue={editingEvent.end && !editingEvent.allDay && format(editingEvent.end, "yyyy-MM-dd") !== format(editingEvent.start, "yyyy-MM-dd") ? format(editingEvent.end, "yyyy-MM-dd") : ""}
                      placeholder="Different end date for multi-day events"
                    />
                    <p className="text-[11px] text-muted-foreground">Optional. Leave blank for same-day event.</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Checkbox id="edit-event-allday" name="allDay" defaultChecked={editingEvent.allDay} />
                  <Label htmlFor="edit-event-allday">All day</Label>
                  <span className="text-[11px] text-muted-foreground">Creates a date-only event (no time).</span>
                </div>
              </div>

              <details className="group mt-2 border-t pt-3">
                <summary className="flex items-center gap-2 cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground select-none">
                  <ChevronRight className="h-4 w-4 shrink-0 transition-transform group-open:rotate-90" />
                  Optional details
                </summary>
                <div className="mt-3 space-y-3 animate-in slide-in-from-top-2 duration-150">
                  <div className="space-y-2">
                    <Label htmlFor="edit-event-location">Location</Label>
                    <Input id="edit-event-location" name="location" defaultValue={editingEvent.location ?? ""} />
                  </div>
                  <div className="space-y-2">
                    <Label>Colour</Label>
                    <Select name="color" defaultValue={editingEvent.color}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="blue">Blue</SelectItem>
                        <SelectItem value="navy">Navy</SelectItem>
                        <SelectItem value="green">Green</SelectItem>
                        <SelectItem value="amber">Amber</SelectItem>
                        <SelectItem value="rose">Rose</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-event-description">Details</Label>
                    <Textarea id="edit-event-description" name="description" defaultValue={editingEvent.description ?? ""} className="min-h-[70px]" />
                  </div>
                </div>
              </details>

              <div className="flex items-center justify-end gap-2 border-t pt-4 mt-4">
                <Button type="submit" className="w-full sm:w-auto">Save changes</Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setEditingEvent(null)}>
                  Cancel
                </Button>
              </div>
            </ActionForm>
          ) : (
            <div className="space-y-3">
              {(() => {
                const key = detailDate ? format(detailDate, "yyyy-MM-dd") : "";
                const dayEvents = eventsByDay.get(key) ?? [];
                const dayReminders = remindersByDay.get(key) ?? [];
                if (dayEvents.length === 0 && dayReminders.length === 0) {
                  return (
                    <EmptyState
                      icon={CalendarDays}
                      title="Nothing scheduled"
                      description="This day is clear."
                    />
                  );
                }
                return (
                  <>
                    {dayEvents.map((event) => (
                      <div
                        key={event.id}
                        onDoubleClick={() => setStarMenuId(event.id)}
                        className="rounded-xl border p-3"
                      >
                        <div className="flex items-start gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              {starredIds.has(event.id) ? (
                                <Star className="h-3.5 w-3.5 shrink-0 fill-yellow-400 text-yellow-500" />
                              ) : null}
                              <p className="truncate text-sm font-medium text-navy-950">{event.title}</p>
                            </div>
                            <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                              <p className="flex items-center gap-1">
                                <Clock3 className="h-3 w-3" />
                                {event.allDay ? "All day" : format(event.start, "HH:mm")}
                                {event.end && !event.allDay ? ` – ${format(event.end, "HH:mm")}` : ""}
                              </p>
                              {event.location ? (
                                <p className="flex items-center gap-1">
                                  <MapPin className="h-3 w-3" />
                                  <span className="truncate">{event.location}</span>
                                </p>
                              ) : null}
                            </div>
                            {event.description ? (
                              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{event.description}</p>
                            ) : null}
                          </div>
                          <div className="flex shrink-0 items-center gap-0.5">
                            {starMenuId === event.id ? (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7"
                                onClick={() => toggleStar(event.id)}
                                aria-label={starredIds.has(event.id) ? "Unstar" : "Star"}
                              >
                                <Star
                                  className={cn(
                                    "h-4 w-4",
                                    starredIds.has(event.id)
                                      ? "fill-yellow-400 text-yellow-500"
                                      : "text-muted-foreground"
                                  )}
                                />
                              </Button>
                            ) : null}
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              onClick={() => setEditingEvent(event)}
                              aria-label="Edit"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <ConfirmDelete
                              action={deleteEventAction}
                              id={event.id}
                              title="Delete this event?"
                              description="The event will be removed from your calendar."
                            />
                          </div>
                        </div>
                      </div>
                    ))}

                    {dayReminders.length > 0 ? (
                      <div className="space-y-1.5">
                        {dayReminders.map((reminder) => (
                          <button
                            key={reminder.id}
                            type="button"
                            onClick={() => setEditingReminder(reminder)}
                            className={cn(
                              "flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors hover:opacity-80",
                              getReminderChipStyle(reminder)
                            )}
                          >
                            <BellRing className="h-3.5 w-3.5" />
                            <span className="min-w-0 flex-1 truncate">{reminder.title}</span>
                            <span className="text-[10px] opacity-80">{formatTime(reminder.remindAt)}</span>
                          </button>
                        ))}
                      </div>
                    ) : null}

                    {(notesByDay.get(detailDate ? format(detailDate, "yyyy-MM-dd") : "") ?? []).length > 0 ? (
                      <div className="space-y-1.5">
                        {(notesByDay.get(detailDate ? format(detailDate, "yyyy-MM-dd") : "") ?? []).map((note) => (
                          <button
                            key={note.id}
                            type="button"
                            onClick={() => setEditingNote(note)}
                            className="flex w-full items-center gap-2 rounded-lg bg-yellow-50 px-2.5 py-1.5 text-left text-xs text-yellow-700 transition-colors hover:opacity-80"
                          >
                            <StickyNote className="h-3.5 w-3.5" />
                            <span className="min-w-0 flex-1 truncate">{note.title}</span>
                            {note.noteTime ? <span className="text-[10px] opacity-80">{note.noteTime}</span> : null}
                          </button>
                        ))}
                      </div>
                    ) : null}

                    <p className="text-center text-[10px] text-muted-foreground">
                      Double-click an event to star it.
                    </p>
                  </>
                );
              })()}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingReminder} onOpenChange={(open) => { if (!open) setEditingReminder(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit reminder</DialogTitle>
          </DialogHeader>
          {editingReminder ? (
            <ActionForm
              action={updateReminderAction}
              submitLabel="Save changes"
              pendingLabel="Saving..."
              footerClassName="justify-start"
              onSuccess={() => setEditingReminder(null)}
            >
              <input type="hidden" name="id" value={editingReminder.id} />
              <input type="hidden" name="type" value={editingReminder.type} />
              <input type="hidden" name="remindBefore" value={editingReminder.remindBefore} />
              <div className="space-y-2">
                <Label htmlFor="cal-edit-title">Reminder</Label>
                <Input id="cal-edit-title" name="title" defaultValue={editingReminder.title} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cal-edit-when">When?</Label>
                <Input
                  id="cal-edit-when"
                  name="remindAt"
                  type="datetime-local"
                  defaultValue={toDateTimeLocalValue(editingReminder.remindAt)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Repeat?</Label>
                <Select name="repeat" defaultValue={editingReminder.repeat}>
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
              <div className="flex items-center gap-2">
                <Checkbox id="cal-edit-email" name="emailReminder" defaultChecked={editingReminder.emailReminder} />
                <Label htmlFor="cal-edit-email">Remind me by email</Label>
              </div>
              <div className="space-y-2">
                <Label htmlFor="cal-edit-notes">Notes</Label>
                <Textarea
                  id="cal-edit-notes"
                  name="notes"
                  defaultValue={editingReminder.notes ?? ""}
                  className="min-h-[70px]"
                />
              </div>
            </ActionForm>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingNote} onOpenChange={(open) => { if (!open) setEditingNote(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit note</DialogTitle>
          </DialogHeader>
          {editingNote ? (
            <ActionForm
              action={updateNoteAction}
              submitLabel="Save changes"
              pendingLabel="Saving..."
              footerClassName="justify-start"
              onSuccess={() => setEditingNote(null)}
            >
              <input type="hidden" name="id" value={editingNote.id} />
              <input type="hidden" name="type" value={editingNote.type} />
              <input type="hidden" name="pinned" value={editingNote.pinned ? "on" : ""} />
              <div className="space-y-2">
                <Label htmlFor="cal-note-title">Title</Label>
                <Input id="cal-note-title" name="title" defaultValue={editingNote.title} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cal-note-content">Note</Label>
                <Textarea id="cal-note-content" name="content" defaultValue={editingNote.content} className="min-h-[120px]" required />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="cal-note-date">Date</Label>
                  <Input id="cal-note-date" name="noteDate" type="date" defaultValue={editingNote.noteDate ?? ""} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cal-note-time">Time</Label>
                  <Input id="cal-note-time" name="noteTime" type="time" defaultValue={editingNote.noteTime ?? ""} />
                </div>
              </div>
            </ActionForm>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}