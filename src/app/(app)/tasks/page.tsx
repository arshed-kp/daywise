import type { Metadata } from "next";
import { Suspense } from "react";
import { startOfDay } from "date-fns";
import {
  CalendarClock,
  CheckCircle2,
  ListChecks,
  Plus
} from "lucide-react";
import { createTaskAction } from "@/actions/tasks";
import { ActionForm } from "@/components/ui/action-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import { Textarea } from "@/components/ui/textarea";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { TaskListClient } from "@/components/tasks/TaskListClient";

export const metadata: Metadata = {
  title: "Tasks"
};

export default async function TasksPage() {
  const user = await requireUser();
  const tasks = await db.task.findMany({
    where: { userId: user.id },
    orderBy: [{ completed: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }]
  });

  const todayStart = startOfDay(new Date());
  const openTasks = tasks.filter((task) => !task.completed);
  const completedTasks = tasks.filter((task) => task.completed);
  const overdueTasks = openTasks.filter(
    (task) => task.dueDate && task.dueDate < todayStart
  );

  return (
    <div className="page-shell">
      <PageHeader
        title="Tasks"
        description="Keep the next action visible and let the rest wait."
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Open tasks"
          value={String(openTasks.length)}
          hint="Things still in motion"
          icon={ListChecks}
          tone="blue"
        />
        <StatCard
          label="Overdue"
          value={String(overdueTasks.length)}
          hint="Carried over from earlier"
          icon={CalendarClock}
          tone={overdueTasks.length > 0 ? "rose" : "green"}
        />
        <StatCard
          label="Completed"
          value={String(completedTasks.length)}
          hint="Finished tasks in your history"
          icon={CheckCircle2}
          tone="green"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[370px_1fr]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-yellow-600" />
              Add a task
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Give it a due date only when a date actually matters.
            </p>
          </CardHeader>
          <CardContent>
            <ActionForm
              action={createTaskAction}
              submitLabel="Add task"
              pendingLabel="Adding..."
              footerClassName="justify-start"
            >
              <div className="space-y-2">
                <Label htmlFor="task-title">Task</Label>
                <Input id="task-title" name="title" placeholder="Send the insurance form" required />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="task-due">Due date</Label>
                  <Input id="task-due" name="dueDate" type="date" />
                </div>
                <div className="space-y-2">
                  <Label>Priority</Label>
                  <Select name="priority" defaultValue="medium">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="task-category">Category</Label>
                  <Input id="task-category" name="category" placeholder="Personal" />
                </div>
                <div className="space-y-2">
                  <Label>Repeat</Label>
                  <Select name="recurrence" defaultValue="none">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Does not repeat</SelectItem>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="task-description">Details</Label>
                <Textarea
                  id="task-description"
                  name="description"
                  placeholder="Optional notes"
                  className="min-h-[80px]"
                />
              </div>
            </ActionForm>
          </CardContent>
        </Card>

        <Suspense fallback={<div className="space-y-5 animate-pulse"><div className="h-40 bg-muted/30 rounded-xl" /><div className="h-40 bg-muted/30 rounded-xl" /></div>}>
          <TaskListClient
            openTasks={openTasks}
            completedTasks={completedTasks}
            todayStart={todayStart}
          />
        </Suspense>
      </div>
    </div>
  );
}