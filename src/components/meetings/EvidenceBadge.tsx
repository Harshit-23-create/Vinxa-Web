"use client";

import React from "react";
import { Quote } from "lucide-react";
import type { EvidenceReference } from "@/types";
import { formatTimestamp } from "@/utils/format";

interface EvidenceBadgeProps {
  evidence: EvidenceReference;
  onJump: (segmentId: string, startTime: number) => void;
}

export function EvidenceBadge({ evidence, onJump }: EvidenceBadgeProps) {
  return (
    <button
      type="button"
      onClick={() => onJump(evidence.segmentId, evidence.startTime)}
      title={`Jump to transcript at ${formatTimestamp(evidence.startTime)}`}
      className="group inline-flex max-w-full items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1 text-left text-xs text-primary transition-colors hover:bg-primary/20"
    >
      <Quote className="h-3 w-3 shrink-0" />
      <span className="font-mono font-semibold shrink-0">
        {formatTimestamp(evidence.startTime)}
      </span>
      <span className="font-medium shrink-0">{evidence.speaker}:</span>
      <span className="truncate text-muted-foreground group-hover:text-foreground">
        &ldquo;{evidence.quote}&rdquo;
      </span>
    </button>
  );
}
