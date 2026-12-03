"use client";

import { useState } from "react";
import { addMonths, endOfMonth, endOfWeek, format, isSameMonth, isToday, startOfMonth, startOfWeek } from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, MapPin, Plus, X, BellRing } from "lucide-react";
import { createEventAction, deleteEventAction } from "@/actions/events";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toDateTimeLocalValue } from "@/lib/dates";
import { cn } from "@/lib/utils";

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
  completed: boolean;
  completedAt: Date | null;
  notes: string | null;
}

interface CalendarClientProps {
  initialMonthStart: Date;
  initialEvents: CalendarEvent[];
  upcomingEvents: CalendarEvent[];
  initialReminders: CalendarReminder[];
}

export function CalendarClient({ initialMonthStart, initialEvents, upcomingEvents, initialReminders }: CalendarClientProps) {
  const [monthStart, setMonthStart] = useState(initialMonthStart);
  const [events] = useState(initialEvents);
  const [upcoming] = useState(upcomingEvents);
  const [reminders] = useState(initialReminders);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showForm, setShowForm] = useState(false);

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

  const handleDayClick = (day: Date) => {
    setSelectedDate(day);
    setShowForm(true);
  };

  const handleFormSuccess = () => {
    setShowForm(false);
    setSelectedDate(null);
  };

  const handleMonthChange = (newMonthStart: Date) => {
    setMonthStart(newMonthStart);
    setShowForm(false);
    setSelectedDate(null);
  };

  const defaultStart = selectedDate
    ? toDateTimeLocalValue(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate(), 9, 0))
    : toDateTimeLocalValue(new Date(Date.now() + 60 * 60 * 1000));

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
                <Button variant="ghost" size="icon" onClick={() => { setShowForm(false); setSelectedDate(null); }} aria-label="Close form">
                  <X className="h-4 w-4" />
                </Button>
              </CardHeader>
              <CardContent>
                <ActionForm
                  action={createEventAction}
                  submitLabel="Add event"
                  pendingLabel="Adding..."
                  footerClassName="justify-start"
                  onSuccess={handleFormSuccess}
                >
                  <div className="space-y-2">
                    <Label htmlFor="event-title">Event</Label>
                    <Input id="event-title" name="title" placeholder="Dentist appointment" required />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
                    <div className="space-y-2">
                      <Label htmlFor="event-start">Starts</Label>
                      <Input
                        id="event-start"
                        name="start"
                        type="datetime-local"
                        defaultValue={defaultStart}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="event-end">Ends</Label>
                      <Input id="event-end" name="end" type="datetime-local" />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox id="event-allday" name="allDay" />
                    <Label htmlFor="event-allday">All day</Label>
                  </div>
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
    </div>
  );
}