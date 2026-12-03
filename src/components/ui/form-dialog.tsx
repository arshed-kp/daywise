"use client";

import { useState } from "react";
import { LogIn, Pencil, Plus, ScanText, Trash2, Upload } from "lucide-react";
import { ActionForm } from "@/components/ui/action-form";
import { Button, type ButtonProps } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from "@/components/ui/dialog";
import type { ActionResult } from "@/lib/types";

const triggerIcons = {
  plus: Plus,
  upload: Upload,
  pencil: Pencil,
  scan: ScanText,
  login: LogIn,
  trash2: Trash2
};

export type DialogTriggerIcon = keyof typeof triggerIcons;

export function FormDialog({
  triggerLabel,
  triggerIcon,
  triggerVariant = "outline",
  triggerSize = "sm",
  title,
  description,
  action,
  submitLabel,
  pendingLabel,
  children,
  dialogClassName
}: {
  triggerLabel: string;
  triggerIcon?: DialogTriggerIcon;
  triggerVariant?: ButtonProps["variant"];
  triggerSize?: ButtonProps["size"];
  title: string;
  description?: string;
  action: (formData: FormData) => Promise<ActionResult>;
  submitLabel: string;
  pendingLabel?: string;
  children: React.ReactNode;
  dialogClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const TriggerIcon = triggerIcon ? triggerIcons[triggerIcon] : null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={triggerVariant} size={triggerSize}>
          {TriggerIcon ? <TriggerIcon className="h-3.5 w-3.5" /> : null}
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className={dialogClassName}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <ActionForm
          action={action}
          submitLabel={submitLabel}
          pendingLabel={pendingLabel}
          onSuccess={() => setOpen(false)}
          secondaryAction={
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
          }
        >
          {children}
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}
