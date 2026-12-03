"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function ConfirmDelete({
  action,
  id,
  title = "Delete this item?",
  description = "This action cannot be undone.",
  label,
  onSuccess
}: {
  action: (formData: FormData) => void | Promise<void>;
  id: string;
  title?: string;
  description?: string;
  label?: string;
  onSuccess?: () => void;
}) {
  const [pending, setPending] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    const formData = new FormData(event.currentTarget);
    await action(formData);
    setPending(false);
    onSuccess?.();
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size={label ? "sm" : "icon"}
          className={label ? "text-rose-600 hover:bg-rose-50 hover:text-rose-700" : "text-muted-foreground hover:bg-rose-50 hover:text-rose-700"}
          aria-label={label || "Delete"}
        >
          <Trash2 className="h-4 w-4" />
          {label ? <span>{label}</span> : null}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <input type="hidden" name="id" value={id} />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
