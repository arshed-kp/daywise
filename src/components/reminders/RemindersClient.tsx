"use client";

import { useState } from "react";
import { BellRing, CheckCircle2, Clock3, Plus, Repeat2 } from "lucide-react";
import {
  completeReminderAction,
  createReminderAction,
  deleteReminderAction
} from "@/actions/reminders";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ClickableStatCard } from "@/components/ui/clickable-stat-card";
import { Textarea } from "@/components/ui/textarea";
import {
  friendlyDay,
  formatTime,
  relativeTime
} from "@/lib/dates";
import { cn } from "@/lib/utils";

type Filter = "all" | "upcoming" | "overdue" | "completed";

const filterLabels: Record<Filter, { title: string; badge: string; icon: typeof BellRing; tone: "blue" | "rose" | "green" }> = {
  all: { title: "All reminders", badge: "all", icon: BellRing, tone: "blue" },
  upcoming: { title: "Upcoming reminders", badge: "waiting", icon: BellRing, tone: "blue" },
  overdue: { title: "Overdue reminders", badge: "missed", icon: Clock3, tone: "rose" },
  completed: { title: "Completed reminders", badge: "done", icon: CheckCircle2, tone: "green" }
};

interface Reminder {
  id: string;
  userId: string;
  title: string;
  notes: string | null;
  remindAt: Date;
  repeat: string;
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

export function RemindersClient({
  initialReminders,
  defaultDate
}: RemindersClientProps) {
  const [filter, setFilter] = useState<Filter>("all");
  const [reminders, setReminders] = useState(initialReminders);
  const now = new Date();

  const upcoming = reminders.filter((r) => !r.completed && r.remindAt >= now);
  const overdue = reminders.filter((r) => !r.completed && r.remindAt < now);
  const completed = reminders.filter((r) => r.completed);

  const filteredReminders = reminders.filter((r) => {
    if (filter === "upcoming") return !r.completed && r.remindAt >= now;
    if (filter === "overdue") return !r.completed && r.remindAt < now;
    if (filter === "completed") return r.completed;
    return true;
  });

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

  const getReminderStatus = (reminder: Reminder) => {
    if (reminder.completed) return "completed";
    return reminder.remindAt < now ? "overdue" : "upcoming";
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[370px_1fr]">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-blue-600" />
            New reminder
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Use recurring reminders for bills, renewals and repeat dates.
          </p>
        </CardHeader>
        <CardContent>
          <ActionForm
            action={createReminderAction}
            submitLabel="Set reminder"
            pendingLabel="Setting..."
            footerClassName="justify-start"
            onSuccess={() => setReminders((prev) => [...prev, { id: "temp", userId: "", title: "", notes: null, remindAt: new Date(), repeat: "none", completed: false, completedAt: null, source: "manual", createdAt: new Date(), updatedAt: new Date() }])}
          >
            <div className="space-y-2">
              <Label htmlFor="reminder-title">Reminder</Label>
              <Input id="reminder-title" name="title" placeholder="Renew health insurance" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reminder-date">Remind at</Label>
              <Input
                id="reminder-date"
                name="remindAt"
                type="datetime-local"
                defaultValue={defaultDate}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Repeat</Label>
              <Select name="repeat" defaultValue="none">
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Once</SelectItem>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="reminder-notes">Notes</Label>
              <Textarea
                id="reminder-notes"
                name="notes"
                placeholder="Optional details"
                className="min-h-[80px]"
              />
            </div>
          </ActionForm>
        </CardContent>
      </Card>

      <div className="space-y-5">
        <div className="mb-5 grid gap-4 sm:grid-cols-3">
          <ClickableStatCard
            label="Upcoming"
            value={String(upcoming.length)}
            hint="Reminders still waiting"
            icon={BellRing}
            tone="blue"
            active={filter === "upcoming"}
            onClick={() => setFilter("upcoming")}
          />
          <ClickableStatCard
            label="Overdue"
            value={String(overdue.length)}
            hint="Gentle nudges you missed"
            icon={Clock3}
            tone={overdue.length > 0 ? "rose" : "green"}
            active={filter === "overdue"}
            onClick={() => setFilter("overdue")}
          />
          <ClickableStatCard
            label="Completed"
            value={String(completed.length)}
            hint="Reminders you acted on"
            icon={CheckCircle2}
            tone="green"
            active={filter === "completed"}
            onClick={() => setFilter("completed")}
          />
        </div>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>{filterLabels[filter].title}</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                {filter === "upcoming"
                  ? "Mark one done when the nudge has served its purpose."
                  : filter === "overdue"
                    ? "These slipped past. Handle them when you can."
                    : filter === "completed"
                      ? "A quiet record of nudges you handled."
                      : "All your reminders in one place."}
              </p>
            </div>
            <Badge variant={filterLabels[filter].tone}>
              {filteredReminders.length} {filterLabels[filter].badge}
            </Badge>
          </CardHeader>
          <CardContent>
            {filteredReminders.length === 0 ? (
              <EmptyState
                icon={filterLabels[filter].icon}
                title={
                  filter === "upcoming"
                    ? "No upcoming reminders"
                    : filter === "overdue"
                      ? "Nothing overdue"
                      : filter === "completed"
                        ? "No completed reminders"
                        : "No reminders set"
                }
                description={
                  filter === "upcoming"
                    ? "Add a reminder for a bill, renewal or date you do not want to carry in your head."
                    : filter === "overdue"
                      ? "Great! You are caught up on everything."
                      : filter === "completed"
                        ? "Complete a reminder to see it here."
                        : "Add a reminder for a bill, renewal or date you do not want to carry in your head."
                }
              />
            ) : (
              <div className={filter === "completed" ? "space-y-2" : "divide-y"}>
                {filteredReminders.map((reminder) => {
                  const status = getReminderStatus(reminder);
                  const isOverdue = status === "overdue";
                  const isCompleted = status === "completed";
                  return (
                    <div
                      key={reminder.id}
                      className={cn(
                        "flex items-start gap-2 py-3 first:pt-0 last:pb-0",
                        isCompleted && "opacity-60"
                      )}
                    >
                      <form
                        action={completeReminderAction}
                        className="pt-0.5"
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleComplete(reminder.id, reminder.completed);
                        }}
                      >
                        <input type="hidden" name="id" value={reminder.id} />
                        <button
                          type="submit"
                          aria-label={isCompleted ? `Reopen ${reminder.title}` : `Complete ${reminder.title}`}
                          className="rounded-full p-0.5 focus:outline-none focus:ring-2 focus:ring-ring"
                        >
                          {isCompleted ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                          ) : (
                            <span className="block h-5 w-5 rounded-full border-2 border-slate-300 transition-colors hover:border-primary" />
                          )}
                        </button>
                      </form>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className={cn("text-sm font-medium text-navy-950", isCompleted && "line-through")}>
                            {reminder.title}
                          </p>
                          {reminder.repeat !== "none" ? (
                            <Badge variant="muted" className="gap-1 px-1.5 py-0 text-[10px]">
                              <Repeat2 className="h-2.5 w-2.5" />
                              {reminder.repeat}
                            </Badge>
                          ) : null}
                          {isOverdue ? <Badge variant="rose">Overdue</Badge> : null}
                          {isCompleted ? <Badge variant="green">Completed</Badge> : null}
                        </div>
                        <p
                          className={cn(
                            "mt-1 text-xs",
                            isOverdue ? "font-medium text-rose-600" : isCompleted ? "text-green-600" : "text-muted-foreground"
                          )}
                        >
                          {friendlyDay(reminder.remindAt)} at {formatTime(reminder.remindAt)}
                          <span className="ml-2 text-[10px] font-medium">
                            {reminder.completed && reminder.completedAt
                              ? `Completed ${friendlyDay(reminder.completedAt)}`
                              : relativeTime(reminder.remindAt)}
                          </span>
                        </p>
                        {reminder.notes ? (
                          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                            {reminder.notes}
                          </p>
                        ) : null}
                      </div>

                      <ConfirmDelete
                        action={deleteReminderAction}
                        id={reminder.id}
                        title="Delete this reminder?"
                        description="The reminder will be removed permanently."
                        onSuccess={() => handleDelete(reminder.id)}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}