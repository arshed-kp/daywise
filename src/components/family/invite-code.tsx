"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function InviteCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success("Invite code copied.");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy the code.");
    }
  }

  return (
    <div className="flex items-center gap-2 rounded-xl border bg-muted/30 px-3 py-2">
      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        Invite
      </span>
      <code className="font-mono text-sm font-semibold tracking-widest text-navy-950">
        {code}
      </code>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="ml-auto h-7 w-7"
        onClick={copy}
        aria-label="Copy invite code"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-600" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
      </Button>
    </div>
  );
}
