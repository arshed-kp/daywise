"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form-message";
import { cn } from "@/lib/utils";
import type { ActionResult } from "@/lib/types";

export function ActionForm({
  action,
  children,
  submitLabel,
  pendingLabel = "Saving...",
  className,
  footerClassName,
  resetOnSuccess = true,
  onSuccess,
  secondaryAction
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  children: React.ReactNode;
  submitLabel: string;
  pendingLabel?: string;
  className?: string;
  footerClassName?: string;
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
  secondaryAction?: React.ReactNode;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const formData = new FormData(event.currentTarget);

    startTransition(async () => {
      const result = await action(formData);
      if (result.ok) {
        toast.success(result.message);
        if (resetOnSuccess) formRef.current?.reset();
        router.refresh();
        onSuccess?.();
        return;
      }

      const firstFieldError = result.fieldErrors
        ? Object.values(result.fieldErrors).flat().filter(Boolean)[0]
        : undefined;
      setError(firstFieldError || result.message);
    });
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className={cn("space-y-4", className)}
    >
      <FormMessage message={error} />
      {children}
      <div className={cn("flex items-center justify-end gap-2 border-t pt-4", footerClassName)}>
        {secondaryAction}
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {pending ? pendingLabel : submitLabel}
        </Button>
      </div>
    </form>
  );
}
