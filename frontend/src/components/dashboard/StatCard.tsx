import React from "react";
import { LucideIcon } from "lucide-react";
import { cn } from "@/utils/cn";

type AccentTone = "violet" | "blue" | "amber" | "emerald";

const TONE_CLASSES: Record<AccentTone, string> = {
  violet:
    "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20",
  blue: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  amber:
    "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  emerald:
    "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
};

interface StatCardProps {
  label: string;
  value: string | number;
  description: string;
  icon: LucideIcon;
  tone: AccentTone;
  trendLabel?: string;
}

export function StatCard({
  label,
  value,
  description,
  icon: Icon,
  tone,
  trendLabel,
}: StatCardProps) {
  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-border/80 bg-card p-4 sm:p-5 transition-colors hover:border-border">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {label}
        </span>
        <span
          className={cn(
            "flex h-7 w-7 items-center justify-center rounded-md border shrink-0",
            TONE_CLASSES[tone]
          )}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>

      <div className="mt-2.5">
        <p className="text-2xl sm:text-[28px] font-semibold tracking-tight tabular-nums text-foreground">
          {value}
        </p>
        <div className="mt-1 flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground truncate">{description}</p>
          {trendLabel ? (
            <span className="text-[11px] font-medium text-muted-foreground shrink-0">
              {trendLabel}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
