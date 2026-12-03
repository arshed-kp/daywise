"use client";

import { useState, useEffect } from "react";
import { X, Calendar, Tag, Repeat, Clock, AlertCircle, CheckCircle2, Trash2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { friendlyDay, toDateInputValue } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { updateTaskAction, toggleTaskAction, deleteTaskAction } from "@/actions/tasks";
import { ActionForm } from "@/components/ui/action-form";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

interface TaskDetailsDialogProps {
  task: {
    id: string;
    title: string;
    description: string | null;
    category: string | null;
    priority: string;
    dueDate: Date | null;
    recurrence: string;
    completed: boolean;
    completedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTaskChange: () => void;
}

const priorityLabels: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High"
};

const priorityColors: Record<string, "rose" | "blue" | "muted"> = {
  low: "muted",
  medium: "blue",
  high: "rose"
};

const recurrenceLabels: Record<string, string> = {
  none: "Does not repeat",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly"
};

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-2", className)}>
      <Label>{label}</Label>
      {children}
    </div>
  );
}

export function TaskDetailsDialog({ task, open, onOpenChange, onTaskChange }: TaskDetailsDialogProps) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (open) {
      setEditing(false);
      setDeleting(false);
    }
  }, [open]);

  const handleClose = () => {
    onOpenChange(false);
  };

  const handleEdit = () => {
    setEditing(true);
  };

  const handleCancelEdit = () => {
    setEditing(false);
  };

  const handleComplete = async () => {
    if (!task) return;
    const formData = new FormData();
    formData.set("id", task.id);
    await toggleTaskAction(formData);
    toast.success(task.completed ? "Task reopened" : "Task completed");
    onTaskChange();
    handleClose();
  };

  const handleUpdate = async (formData: FormData) => {
    formData.set("id", task!.id);
    const result = await updateTaskAction(formData);
    if (result.ok) {
      toast.success("Task updated");
      setEditing(false);
      onTaskChange();
      router.refresh();
    } else {
      toast.error(result.message);
    }
    return result;
  };

  const handleDelete = async () => {
    if (!task) return;
    const formData = new FormData();
    formData.set("id", task.id);
    await deleteTaskAction(formData);
    toast.success("Task deleted");
    onTaskChange();
    handleClose();
  };

  if (!task || !open) return null;

  const overdue = task.dueDate && new Date(task.dueDate) < new Date() && !task.completed;
  const statusLabel = task.completed ? "Completed" : overdue ? "Overdue" : "Open";
  const statusColor = task.completed ? "green" : overdue ? "rose" : "blue";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="fixed inset-0 bg-black/30 backdrop-blur-sm"
        onClick={handleClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-hidden rounded-2xl bg-white shadow-xl border border-yellow-200">
        <div className="flex items-center justify-between border-b border-yellow-100 px-4 py-3">
          <CardTitle className="text-base font-semibold text-navy-950">Task Details</CardTitle>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleClose}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="p-4 overflow-y-auto max-h-[calc(90vh-60px)]">
          {!editing && !deleting ? (
            <ViewMode task={task} statusLabel={statusLabel} statusColor={statusColor} onEdit={handleEdit} onComplete={handleComplete} onDeleteClick={() => setDeleting(true)} onClose={handleClose} />
          ) : editing ? (
            <EditMode task={task} onSave={handleUpdate} onCancel={handleCancelEdit} />
          ) : (
            <DeleteMode task={task} onConfirm={handleDelete} onCancel={() => setDeleting(false)} />
          )}
        </div>
      </div>
    </div>
  );
}

function ViewMode({
  task,
  statusLabel,
  statusColor,
  onEdit,
  onComplete,
  onDeleteClick,
  onClose
}: {
  task: NonNullable<TaskDetailsDialogProps["task"]>;
  statusLabel: string;
  statusColor: "green" | "rose" | "blue";
  onEdit: () => void;
  onComplete: () => void;
  onDeleteClick: () => void;
  onClose: () => void;
}) {
  const overdue = task.dueDate && new Date(task.dueDate) < new Date() && !task.completed;

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <h3 className="text-lg font-semibold text-navy-950">{task.title}</h3>
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant={statusColor}>{statusLabel}</Badge>
          <Badge variant={priorityColors[task.priority] as "rose" | "blue" | "muted"} className="capitalize">
            {priorityLabels[task.priority]}
          </Badge>
          {task.recurrence !== "none" && (
            <Badge variant="outline" className="flex items-center gap-1">
              <Repeat className="h-3 w-3" />
              {recurrenceLabels[task.recurrence]}
            </Badge>
          )}
        </div>
      </div>

      <Separator />

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-muted-foreground">Due Date</Label>
          <div className="flex items-center gap-2 text-sm text-navy-950">
            {task.dueDate ? (
              <>
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className={overdue ? "text-rose-600" : undefined}>
                  {friendlyDay(new Date(task.dueDate))}
                  {overdue && " (Overdue)"}
                </span>
              </>
            ) : (
              <span className="text-muted-foreground">No due date</span>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-muted-foreground">Category</Label>
          <div className="flex items-center gap-2 text-sm text-navy-950">
            <Tag className="h-4 w-4 text-muted-foreground" />
            <span>{task.category || "Uncategorized"}</span>
          </div>
        </div>
      </div>

      {task.description && (
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-muted-foreground">Details</Label>
          <p className="text-sm text-navy-950 whitespace-pre-wrap">{task.description}</p>
        </div>
      )}

      <Separator />

      <div className="grid gap-3 sm:grid-cols-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" />
          <span>Created {friendlyDay(new Date(task.createdAt))}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <AlertCircle className="h-3.5 w-3.5" />
          <span>Updated {friendlyDay(new Date(task.updatedAt))}</span>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2 pt-2">
        <Button variant="outline" onClick={onEdit} className="flex-1">
          <Pencil className="h-4 w-4 mr-2" />
          Edit
        </Button>
        <Button
          variant={task.completed ? "outline" : "default"}
          onClick={onComplete}
          className="flex-1 bg-yellow-500 hover:bg-yellow-600 text-navy-950"
        >
          <CheckCircle2 className="h-4 w-4 mr-2" />
          {task.completed ? "Reopen" : "Complete"}
        </Button>
        <Button variant="destructive" onClick={onDeleteClick} className="flex-1">
          <Trash2 className="h-4 w-4 mr-2" />
          Delete
        </Button>
        <Button variant="ghost" onClick={onClose} className="flex-1">
          Close
        </Button>
      </div>
    </div>
  );
}

import type { ActionResult } from "@/lib/types";

function EditMode({
  task,
  onSave,
  onCancel
}: {
  task: NonNullable<TaskDetailsDialogProps["task"]>;
  onSave: (formData: FormData) => Promise<ActionResult>;
  onCancel: () => void;
}) {
  return (
    <ActionForm action={onSave} submitLabel="Save changes" pendingLabel="Saving...">
      <input type="hidden" name="id" value={task.id} />
      <Field label="Task">
        <Input name="title" defaultValue={task.title} required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Due date">
          <Input name="dueDate" type="date" defaultValue={task.dueDate ? toDateInputValue(new Date(task.dueDate)) : ""} />
        </Field>
        <Field label="Priority">
          <Select name="priority" defaultValue={task.priority}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="low">Low</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="high">High</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category">
          <Input name="category" defaultValue={task.category || ""} placeholder="Personal" />
        </Field>
        <Field label="Repeat">
          <Select name="recurrence" defaultValue={task.recurrence}>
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
        </Field>
      </div>
      <Field label="Details">
        <Textarea name="description" defaultValue={task.description || ""} placeholder="Optional notes" className="min-h-[80px]" />
      </Field>
      <div className="flex justify-end gap-2 border-t pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </ActionForm>
  );
}

function DeleteMode({
  task,
  onConfirm,
  onCancel
}: {
  task: NonNullable<TaskDetailsDialogProps["task"]>;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="space-y-4 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">
        <Trash2 className="h-6 w-6" />
      </div>
      <div>
        <h3 className="text-lg font-semibold text-navy-950">Delete this task?</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          This will permanently remove &quot;{task.title}&quot; from your list.
        </p>
      </div>
      <div className="flex justify-center gap-2">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="destructive" onClick={onConfirm}>
          Delete permanently
        </Button>
      </div>
    </div>
  );
}