"use client";

import { LucideIcon } from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";

export function ClickableStatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "blue",
  active,
  onClick
}: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: "blue" | "navy" | "green" | "amber" | "rose";
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="w-full text-left">
      <div className={active ? "ring-2 ring-yellow-400 shadow-lg rounded-xl" : ""}>
        <StatCard
          label={label}
          value={value}
          hint={hint}
          icon={Icon}
          tone={tone}
          className={active ? "ring-2 ring-yellow-400" : ""}
        />
      </div>
    </button>
  );
}