"use client";

import React, { useEffect, useRef } from "react";
import {
  BookmarkPlus,
  Wifi,
  WifiOff,
  Loader2,
  Captions,
  ArrowDownCircle,
} from "lucide-react";
import type { HighlightItem, TranscriptSegment } from "@/types";
import type { WsConnectionState } from "@/hooks/useWebSocket";
import { formatTimestamp } from "@/utils/format";
import { cn } from "@/utils/cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface LiveTranscriptPanelProps {
  segments: TranscriptSegment[];
  interimSegment: TranscriptSegment | null;
  highlights: HighlightItem[];
  wsState: WsConnectionState;
  reconnectAttempt: number;
  wsError: string | null;
  recordingActive: boolean;
  highlightsSupported: boolean;
  autoScroll: boolean;
  onToggleAutoScroll: () => void;
  onHighlightNow: () => void;
  onHighlightSegment: (segment: TranscriptSegment) => void;
}

export function LiveTranscriptPanel({
  segments,
  interimSegment,
  highlights,
  wsState,
  reconnectAttempt,
  wsError,
  recordingActive,
  highlightsSupported,
  autoScroll,
  onToggleAutoScroll,
  onHighlightNow,
  onHighlightSegment,
}: LiveTranscriptPanelProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (autoScroll && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [segments, interimSegment, autoScroll]);

  const wsBadge = () => {
    if (wsState === "connected") {
      return (
        <Badge variant="success">
          <Wifi className="h-3 w-3" />
          Live Stream Connected
        </Badge>
      );
    }
    if (wsState === "connecting") {
      return (
        <Badge variant="secondary">
          <Loader2 className="h-3 w-3 animate-spin" />
          Connecting Stream...
        </Badge>
      );
    }
    if (wsState === "reconnecting") {
      return (
        <Badge variant="warning">
          <Loader2 className="h-3 w-3 animate-spin" />
          Reconnecting (attempt {reconnectAttempt})
        </Badge>
      );
    }
    if (wsState === "error" || wsState === "unavailable") {
      return (
        <Badge variant="destructive">
          <WifiOff className="h-3 w-3" />
          Stream Offline
        </Badge>
      );
    }
    return <Badge variant="outline">Stream Idle</Badge>;
  };

  return (
    <div className="flex h-full min-h-[540px] flex-col rounded-2xl border border-border bg-card/90 backdrop-blur-md overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex items-center gap-2.5">
          <Captions className="h-5 w-5 text-primary" />
          <div>
            <h2 className="text-base font-semibold">Live Transcript</h2>
            <p className="text-xs text-muted-foreground">
              Real-time speaker attribution &amp; timestamps
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {wsBadge()}
          <Button
            type="button"
            variant={autoScroll ? "secondary" : "outline"}
            size="sm"
            onClick={onToggleAutoScroll}
            className="gap-1.5 text-xs"
          >
            <ArrowDownCircle className="h-3.5 w-3.5" />
            {autoScroll ? "Auto-scroll On" : "Auto-scroll Off"}
          </Button>
          {highlightsSupported ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!recordingActive}
              onClick={onHighlightNow}
              className="gap-1.5 text-xs"
            >
              <BookmarkPlus className="h-3.5 w-3.5 text-primary" />
              Highlight Moment
            </Button>
          ) : null}
        </div>
      </div>

      {/* WebSocket error banner */}
      {wsError ? (
        <div
          role="status"
          className="border-b border-amber-500/30 bg-amber-500/10 px-5 py-2.5 text-xs text-amber-300"
        >
          {wsError}
        </div>
      ) : null}

      {/* Highlights strip */}
      {highlights.length > 0 ? (
        <div className="border-b border-border bg-muted/30 px-5 py-2.5 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Highlights:
          </span>
          {highlights.map((h) => (
            <Badge key={h.id} variant="default" className="text-[11px]">
              {formatTimestamp(h.timestampSeconds)} · {h.label}
            </Badge>
          ))}
        </div>
      ) : null}

      {/* Transcript stream body */}
      <div
        ref={scrollRef}
        aria-live="polite"
        className="flex-1 overflow-y-auto p-5 space-y-3"
      >
        {segments.length === 0 && !interimSegment ? (
          <div className="flex h-full min-h-[320px] flex-col items-center justify-center text-center px-6">
            <Captions className="h-10 w-10 text-muted-foreground/40 mb-3" />
            <p className="text-sm font-medium">
              {recordingActive
                ? wsState === "connected"
                  ? "Listening for live speech from your backend ASR stream..."
                  : "Audio capture is active, waiting for WebSocket transcription stream..."
                : "Start recording to view live transcription"}
            </p>
            <p className="mt-1.5 max-w-md text-xs text-muted-foreground">
              Vinxa displays only real speech segments received from the live
              WebSocket server—no simulated or placeholder transcript lines are
              generated.
            </p>
          </div>
        ) : (
          <>
            {segments.map((seg) => (
              <div
                key={seg.id}
                className={cn(
                  "group rounded-xl border p-3.5 transition-colors",
                  seg.highlighted
                    ? "border-primary/50 bg-primary/10"
                    : "border-border/80 bg-background/60 hover:bg-muted/40"
                )}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-primary">
                      {seg.speaker}
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {formatTimestamp(seg.startTime)}
                    </span>
                  </div>
                  {highlightsSupported ? (
                    <button
                      type="button"
                      onClick={() => onHighlightSegment(seg)}
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/15 transition-opacity"
                    >
                      <BookmarkPlus className="h-3 w-3" />
                      Highlight
                    </button>
                  ) : null}
                </div>
                <p className="text-sm leading-relaxed text-foreground">
                  {seg.text}
                </p>
              </div>
            ))}

            {interimSegment ? (
              <div className="rounded-xl border border-dashed border-secondary/50 bg-secondary/5 p-3.5">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-semibold text-secondary">
                    {interimSegment.speaker}
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {formatTimestamp(interimSegment.startTime)}
                  </span>
                  <Badge variant="secondary" className="text-[10px]">
                    Interim
                  </Badge>
                </div>
                <p className="text-sm italic text-muted-foreground leading-relaxed">
                  {interimSegment.text}
                </p>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
