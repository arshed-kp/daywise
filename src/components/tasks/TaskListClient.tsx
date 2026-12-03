"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Circle,
  Repeat2
} from "lucide-react";
import { deleteTaskAction, toggleTaskAction } from "@/actions/tasks";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDate, friendlyDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { TaskDetailsDialog } from "@/components/tasks/TaskDetailsDialog";

interface TaskListClientProps {
  openTasks: Awaited<ReturnType<typeof import("@/lib/db").db.task.findMany>>;
  completedTasks: Awaited<ReturnType<typeof import("@/lib/db").db.task.findMany>>;
  todayStart: Date;
}

export function TaskListClient({ openTasks, completedTasks, todayStart }: TaskListClientProps) {
  const [selectedTask, setSelectedTask] = useState<typeof openTasks[0] | typeof completedTasks[0] | null>(null);

  const handleTaskChange = () => {
    // Force re-render by triggering a router refresh
    // The parent server component will re-fetch data
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Open tasks</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              {openTasks.length === 0
                ? "Your open list is clear."
                : `${openTasks.length} task${openTasks.length === 1 ? "" : "s"} waiting.`}
            </p>
          </div>
          <Badge variant="blue">{openTasks.length} open</Badge>
        </CardHeader>
        <CardContent>
          {openTasks.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="No open tasks"
              description="A clear task list is a good place to be. Add something when it is useful."
            />
          ) : (
            <div className="divide-y">
              {openTasks.map((task) => {
                const overdue = task.dueDate && task.dueDate < todayStart;
                return (
                  <div
                    key={task.id}
                    className="flex items-start gap-2 py-3 first:pt-0 last:pb-0 cursor-pointer hover:bg-muted/30 rounded-xl transition-colors"
                    onClick={() => setSelectedTask(task)}
                  >
                    <form action={toggleTaskAction} className="pt-0.5">
                      <input type="hidden" name="id" value={task.id} />
                      <button
                        type="submit"
                        aria-label={`Complete ${task.title}`}
                        className="group rounded-full p-0.5 focus:outline-none focus:ring-2 focus:ring-ring"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Circle className="h-5 w-5 text-slate-300 transition-colors group-hover:text-primary" />
                      </button>
                    </form>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-navy-950">{task.title}</p>
                        <Badge
                          variant={
                            task.priority === "high"
                              ? "rose"
                              : task.priority === "low"
                                ? "muted"
                                : "blue"
                          }
                          className="px-1.5 py-0 text-[10px] capitalize"
                        >
                          {task.priority}
                        </Badge>
                        {task.recurrence !== "none" ? (
                          <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                            <Repeat2 className="h-3 w-3" />
                            {task.recurrence}
                          </span>
                        ) : null}
                      </div>
                      {task.description ? (
                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                          {task.description}
                        </p>
                      ) : null}
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {task.dueDate ? (
                          <span className={overdue ? "font-medium text-rose-600" : undefined}>
                            {overdue ? "Overdue · " : ""}
                            {friendlyDay(task.dueDate)}
                          </span>
                        ) : (
                          <span>No due date</span>
                        )}
                        {task.category ? <span>{task.category}</span> : null}
                      </div>
                    </div>

                    <ConfirmDelete
                      action={deleteTaskAction}
                      id={task.id}
                      title="Delete this task?"
                      description="The task will be removed from your list permanently."
                    />
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Completed</CardTitle>
          <p className="text-xs text-muted-foreground">
            {completedTasks.length} finished task{completedTasks.length === 1 ? "" : "s"}.
          </p>
        </CardHeader>
        <CardContent>
          {completedTasks.length === 0 ? (
            <div className="rounded-xl border border-dashed bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
              Completed tasks will collect here.
            </div>
          ) : (
            <div className="space-y-2">
              {completedTasks.slice(0, 12).map((task) => (
                <div
                  key={task.id}
                  className="flex items-start gap-2 rounded-xl border border-transparent px-1 py-1.5"
                >
                  <form action={toggleTaskAction} className="pt-0.5">
                    <input type="hidden" name="id" value={task.id} />
                    <button
                      type="submit"
                      aria-label={`Reopen ${task.title}`}
                      className="rounded-full p-0.5 focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                    </button>
                  </form>
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-sm text-muted-foreground line-through", task.priority === "high" && "decoration-rose-300")}>
                      {task.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {task.completedAt
                        ? `Completed ${formatDate(task.completedAt, "d MMM")}`
                        : "Completed"}
                    </p>
                  </div>
                  <ConfirmDelete
                    action={deleteTaskAction}
                    id={task.id}
                    title="Delete this task?"
                    description="This completed task will be removed permanently."
                  />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <TaskDetailsDialog
        task={selectedTask}
        open={!!selectedTask}
        onOpenChange={(open) => !open && setSelectedTask(null)}
        onTaskChange={handleTaskChange}
      />
    </div>
  );
}