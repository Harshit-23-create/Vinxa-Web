"use client";

import { useCallback, useMemo, useState } from "react";
import type { TranscriptSegment } from "@/types";
import type { WsTranscriptPayload } from "./useWebSocket";

export function useTranscript(initialSegments: TranscriptSegment[] = []) {
  const [segments, setSegments] = useState<TranscriptSegment[]>(initialSegments);
  const [interimSegment, setInterimSegment] = useState<TranscriptSegment | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [speakerFilter, setSpeakerFilter] = useState<string>("all");
  const [autoScroll, setAutoScroll] = useState<boolean>(true);

  const setInitialSegments = useCallback((next: TranscriptSegment[]) => {
    const seen = new Set<string>();
    const deduped: TranscriptSegment[] = [];
    for (const seg of next) {
      if (!seen.has(seg.id)) {
        seen.add(seg.id);
        deduped.push(seg);
      }
    }
    setSegments(deduped);
    setInterimSegment(null);
  }, []);

  const applyInterim = useCallback((payload: WsTranscriptPayload) => {
    setInterimSegment({
      id: payload.id,
      tempId: payload.tempId,
      speaker: payload.speaker || "Speaker",
      text: payload.text,
      startTime: payload.startTime,
      endTime: payload.endTime,
      confidence: payload.confidence,
      isFinal: false,
    });
  }, []);

  const applyFinal = useCallback((payload: WsTranscriptPayload) => {
    setInterimSegment((current) => {
      if (!current) return null;
      if (
        current.id === payload.id ||
        (payload.tempId && current.tempId === payload.tempId)
      ) {
        return null;
      }
      return current;
    });

    setSegments((prev) => {
      const existingIndex = prev.findIndex(
        (seg) =>
          seg.id === payload.id ||
          (payload.tempId && seg.tempId && seg.tempId === payload.tempId)
      );
      const nextSeg: TranscriptSegment = {
        id: payload.id,
        tempId: payload.tempId,
        speaker: payload.speaker || "Speaker",
        text: payload.text,
        startTime: payload.startTime,
        endTime: payload.endTime,
        confidence: payload.confidence,
        isFinal: true,
      };
      if (existingIndex >= 0) {
        const copy = [...prev];
        copy[existingIndex] = { ...copy[existingIndex], ...nextSeg };
        return copy;
      }
      return [...prev, nextSeg];
    });
  }, []);

  const markSegmentHighlighted = useCallback((segmentId: string) => {
    setSegments((prev) =>
      prev.map((seg) =>
        seg.id === segmentId ? { ...seg, highlighted: true } : seg
      )
    );
  }, []);

  const clearTranscript = useCallback(() => {
    setSegments([]);
    setInterimSegment(null);
    setSearchQuery("");
    setSpeakerFilter("all");
  }, []);

  const speakers = useMemo(() => {
    const set = new Set<string>();
    segments.forEach((s) => {
      if (s.speaker) set.add(s.speaker);
    });
    return Array.from(set);
  }, [segments]);

  const filteredSegments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return segments.filter((seg) => {
      const matchesSpeaker =
        speakerFilter === "all" || seg.speaker === speakerFilter;
      const matchesQuery =
        !q ||
        seg.text.toLowerCase().includes(q) ||
        seg.speaker.toLowerCase().includes(q);
      return matchesSpeaker && matchesQuery;
    });
  }, [segments, searchQuery, speakerFilter]);

  return {
    segments,
    interimSegment,
    filteredSegments,
    speakers,
    searchQuery,
    setSearchQuery,
    speakerFilter,
    setSpeakerFilter,
    autoScroll,
    setAutoScroll,
    setInitialSegments,
    applyInterim,
    applyFinal,
    markSegmentHighlighted,
    clearTranscript,
  };
}
