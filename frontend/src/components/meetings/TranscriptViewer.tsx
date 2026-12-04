"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Search, Captions } from "lucide-react";
import type { TranscriptSegment } from "@/types";
import { formatTimestamp } from "@/utils/format";
import { cn } from "@/utils/cn";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

interface TranscriptViewerProps {
  segments: TranscriptSegment[];
  activeSegmentId?: string | null;
}

export function TranscriptViewer({
  segments,
  activeSegmentId,
}: TranscriptViewerProps) {
  const [query, setQuery] = useState("");
  const [speaker, setSpeaker] = useState("all");

  const speakers = useMemo(() => {
    const set = new Set<string>();
    segments.forEach((s) => {
      if (s.speaker) set.add(s.speaker);
    });
    return Array.from(set);
  }, [segments]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return segments.filter((seg) => {
      const matchSpeaker = speaker === "all" || seg.speaker === speaker;
      const matchQuery =
        !q ||
        seg.text.toLowerCase().includes(q) ||
        seg.speaker.toLowerCase().includes(q);
      return matchSpeaker && matchQuery;
    });
  }, [segments, query, speaker]);

  useEffect(() => {
    if (!activeSegmentId) return;
    const el = document.getElementById(`transcript-seg-${activeSegmentId}`);
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeSegmentId]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 no-print">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search within transcript..."
            aria-label="Search within transcript"
            className="pl-9"
          />
        </div>
        <div className="w-full sm:w-56">
          <Select
            aria-label="Filter transcript by speaker"
            value={speaker}
            onChange={(e) => setSpeaker(e.target.value)}
            options={[
              { value: "all", label: `All Speakers (${speakers.length})` },
              ...speakers.map((s) => ({ value: s, label: s })),
            ]}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Captions}
          title="No transcript segments found"
          description={
            segments.length === 0
              ? "Transcript segments are not available for this meeting yet."
              : "Adjust your search query or speaker filter."
          }
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((seg) => {
            const isActive = activeSegmentId === seg.id;
            return (
              <div
                key={seg.id}
                id={`transcript-seg-${seg.id}`}
                className={cn(
                  "rounded-xl border p-4 transition-all",
                  isActive
                    ? "border-primary bg-primary/15 ring-2 ring-primary/40"
                    : seg.highlighted
                    ? "border-secondary/40 bg-secondary/5"
                    : "border-border bg-card/60"
                )}
              >
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="text-xs font-semibold text-primary">
                    {seg.speaker}
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {formatTimestamp(seg.startTime)}
                    {seg.endTime ? ` – ${formatTimestamp(seg.endTime)}` : ""}
                  </span>
                  {seg.highlighted ? (
                    <Badge variant="secondary" className="text-[10px]">
                      Highlighted
                    </Badge>
                  ) : null}
                </div>
                <p className="text-sm leading-relaxed">{seg.text}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
