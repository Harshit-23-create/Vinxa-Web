"use client";

import React from "react";
import { cn } from "@/utils/cn";

interface WaveformMeterProps {
  bars: number[];
  level: number;
  active: boolean;
  paused?: boolean;
}

export function WaveformMeter({
  bars,
  level,
  active,
  paused = false,
}: WaveformMeterProps) {
  return (
    <div className="rounded-xl border border-border bg-background/70 p-4 space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-muted-foreground">
          Input Audio Level
        </span>
        <span className="font-mono text-foreground">
          {paused ? "Paused" : active ? `${level}%` : "Idle"}
        </span>
      </div>

      <div
        aria-label="Live audio waveform"
        className="flex h-14 items-end justify-between gap-1 px-1"
      >
        {bars.map((val, idx) => {
          const heightPct = active && !paused ? Math.max(8, val) : 8;
          return (
            <span
              key={idx}
              style={{ height: `${heightPct}%` }}
              className={cn(
                "w-full rounded-full transition-all duration-75",
                active && !paused
                  ? "vinxa-brand-gradient opacity-90"
                  : "bg-muted-foreground/25"
              )}
            />
          );
        })}
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full vinxa-brand-gradient transition-all duration-75"
          style={{ width: `${active && !paused ? level : 0}%` }}
        />
      </div>
    </div>
  );
}
