"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowDownLeft,
  BellRing,
  CheckSquare,
  FileText,
  Loader2,
  StickyNote,
  Upload,
  Wallet
} from "lucide-react";
import { quickAddAction } from "@/actions/quick-add";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { FormMessage } from "@/components/ui/form-message";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { toDateInputValue } from "@/lib/dates";

const tabs = [
  { value: "task", label: "Task", icon: CheckSquare },
  { value: "reminder", label: "Reminder", icon: BellRing },
  { value: "expense", label: "Expense", icon: Wallet },
  { value: "income", label: "Income", icon: ArrowDownLeft },
  { value: "note", label: "Note", icon: StickyNote },
  { value: "document", label: "Document", icon: FileText }
];

export function UniversalAddDialog({
  open,
  onOpenChange,
  initialKind
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialKind?: string;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [kind, setKind] = useState(initialKind ?? "task");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const today = toDateInputValue(new Date());

  useEffect(() => {
    if (open && initialKind) setKind(initialKind);
  }, [open, initialKind]);

  function handleOpenChange(nextOpen: boolean) {
    onOpenChange(nextOpen);
    if (!nextOpen) setError(null);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const formData = new FormData(event.currentTarget);
    formData.set("kind", kind);

    startTransition(async () => {
      const result = await quickAddAction(formData);
      if (result.ok) {
        toast.success(result.message);
        formRef.current?.reset();
        handleOpenChange(false);
        router.refresh();
        return;
      }

      const firstFieldError = result.fieldErrors
        ? Object.values(result.fieldErrors).flat().filter(Boolean)[0]
        : undefined;
      setError(firstFieldError || result.message);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-primary">
              <Upload className="h-4 w-4" />
            </span>
            Quick add
          </DialogTitle>
          <DialogDescription>
            Capture something now. DAYWISE files it in the right place.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={kind} onValueChange={(value) => { setKind(value); setError(null); }}>
          <TabsList className="grid h-auto w-full grid-cols-3 gap-1 p-1 sm:grid-cols-6">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <TabsTrigger key={tab.value} value={tab.value} className="gap-1.5 py-2">
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>

          <form ref={formRef} onSubmit={handleSubmit} className="mt-4 space-y-4">
            <input type="hidden" name="kind" value={kind} />
            <FormMessage message={error} />

            <TabsContent value="task" className="mt-0 space-y-4">
              <Field label="Task">
                <Input name="title" placeholder="What needs to be done?" required />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Due date">
                  <Input name="dueDate" type="date" />
                </Field>
                <Field label="Priority">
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
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Category">
                  <Input name="category" placeholder="Personal, Work..." />
                </Field>
                <Field label="Repeat">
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
                </Field>
              </div>
            </TabsContent>

            <TabsContent value="reminder" className="mt-0 space-y-4">
              <Field label="Reminder">
                <Input name="title" placeholder="Pay electricity bill" required />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Remind at">
                  <Input name="remindAt" type="datetime-local" required />
                </Field>
                <Field label="Repeat">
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
                </Field>
              </div>
              <Field label="Notes">
                <Textarea name="notes" placeholder="Optional details" />
              </Field>
            </TabsContent>

            <TabsContent value="expense" className="mt-0 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Expense">
                  <Input name="title" placeholder="Groceries" required />
                </Field>
                <Field label="Amount">
                  <Input name="amount" type="number" min="0.01" step="0.01" required />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Category">
                  <Input name="category" placeholder="Food" defaultValue="Other" required />
                </Field>
                <Field label="Date">
                  <Input name="date" type="date" defaultValue={today} required />
                </Field>
              </div>
              <Field label="Notes">
                <Input name="notes" placeholder="Optional note" />
              </Field>
            </TabsContent>

            <TabsContent value="income" className="mt-0 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Income">
                  <Input name="title" placeholder="Monthly salary" required />
                </Field>
                <Field label="Amount">
                  <Input name="amount" type="number" min="0.01" step="0.01" required />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Category">
                  <Input name="category" placeholder="Salary" defaultValue="Salary" required />
                </Field>
                <Field label="Date">
                  <Input name="date" type="date" defaultValue={today} required />
                </Field>
              </div>
              <Field label="Notes">
                <Input name="notes" placeholder="Optional note" />
              </Field>
            </TabsContent>

            <TabsContent value="note" className="mt-0 space-y-4">
              <Field label="Title">
                <Input name="title" placeholder="A thought, idea or detail" required />
              </Field>
              <Field label="Note">
                <Textarea
                  name="content"
                  placeholder="Write it down before it disappears..."
                  className="min-h-[140px]"
                  required
                />
              </Field>
            </TabsContent>

            <TabsContent value="document" className="mt-0 space-y-4">
              <Field label="Document title">
                <Input name="title" placeholder="Passport, insurance policy..." required />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Category">
                  <Select name="category" defaultValue="Other">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["Identity", "Insurance", "Bills", "Bank", "Certificates", "Medical", "Tax", "Other"].map((category) => (
                        <SelectItem key={category} value={category}>
                          {category}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Expiry date">
                  <Input name="expiryDate" type="date" />
                </Field>
              </div>
              <Field label="Tags">
                <Input name="tags" placeholder="personal, 2026" />
              </Field>
              <Field label="File">
                <Input
                  name="file"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.tif,.tiff,.txt,.csv,.doc,.docx"
                  required
                  className="h-auto py-2 file:mr-3 file:rounded-lg file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-xs file:font-medium"
                />
              </Field>
              <p className="text-xs text-muted-foreground">
                Files stay in private local storage. Maximum size 15 MB.
              </p>
            </TabsContent>

            <div className="flex justify-end gap-2 border-t pt-4">
              <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {pending ? "Adding..." : "Add to DAYWISE"}
              </Button>
            </div>
          </form>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
