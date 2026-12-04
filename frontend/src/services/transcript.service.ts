import type { HighlightItem, MeetingNotes, TranscriptSegment } from "@/types";
import { apiClient } from "./api";
import { demoStore, isDemoMode } from "./demo.store";

export interface TranscriptResponse {
  segments: TranscriptSegment[];
  speakers: string[];
}

interface BackendSegment {
  id: string;
  speaker?: number | string | null;
  speakerLabel?: string | null;
  text: string;
  startTime?: number;
  startMs?: number;
  endTime?: number;
  endMs?: number;
  confidence?: number;
  isFinal?: boolean;
  highlighted?: boolean;
}

export const transcriptService = {
  async getTranscript(
    meetingId: string,
    filters?: { speaker?: string; q?: string }
  ): Promise<TranscriptResponse> {
    if (isDemoMode()) return demoStore.getTranscript(meetingId);
    const res = await apiClient.get<{
      segments: BackendSegment[];
      speakers?: string[];
    }>(`/meetings/${encodeURIComponent(meetingId)}/transcript`, {
      params: filters,
    });
    const segments: TranscriptSegment[] = (res.data.segments ?? []).map((s) => ({
      id: s.id,
      speaker:
        s.speakerLabel ||
        (typeof s.speaker === "string"
          ? s.speaker
          : s.speaker != null
          ? `Speaker ${Number(s.speaker) + 1}`
          : "Speaker"),
      text: s.text,
      startTime:
        typeof s.startTime === "number"
          ? s.startTime
          : Math.round((s.startMs ?? 0) / 1000),
      endTime:
        typeof s.endTime === "number"
          ? s.endTime
          : s.endMs
          ? Math.round(s.endMs / 1000)
          : undefined,
      isFinal: s.isFinal ?? true,
      confidence: s.confidence,
      highlighted: s.highlighted,
    }));

    const speakers =
      res.data.speakers ??
      Array.from(new Set(segments.map((s) => s.speaker).filter(Boolean)));
    return { segments, speakers };
  },

  async addHighlight(
    meetingId: string,
    payload: {
      segmentId?: string;
      timestampSeconds: number;
      label: string;
      note?: string;
    }
  ): Promise<HighlightItem> {
    if (isDemoMode()) return demoStore.addHighlight(meetingId, payload);
    const res = await apiClient.post<{
      highlight: {
        id: string;
        segmentId?: string | null;
        timestampMs?: number;
        timestampSeconds?: number;
        title?: string;
        label?: string;
        note?: string | null;
      };
    }>(`/meetings/${encodeURIComponent(meetingId)}/highlights`, {
      timestampMs: Math.max(0, Math.round(payload.timestampSeconds * 1000)),
      title: payload.label,
      note: payload.note || payload.label,
      ...(payload.segmentId ? { segmentId: payload.segmentId } : {}),
    });
    const h = res.data.highlight;
    return {
      id: h.id,
      segmentId: h.segmentId,
      timestampSeconds:
        typeof h.timestampSeconds === "number"
          ? h.timestampSeconds
          : Math.round((h.timestampMs ?? 0) / 1000),
      label: h.label ?? h.title ?? payload.label,
      note: h.note ?? null,
    };
  },

  async getNotes(meetingId: string): Promise<MeetingNotes> {
    if (isDemoMode()) {
      const m = demoStore.getMeeting(meetingId);
      if (!m?.notes) throw new Error("Notes unavailable");
      return m.notes;
    }
    const res = await apiClient.get<{ notes: MeetingNotes }>(
      `/meetings/${encodeURIComponent(meetingId)}/notes`
    );
    return res.data.notes;
  },

  async updateNotes(
    meetingId: string,
    payload: Partial<Pick<MeetingNotes, "summary" | "keyPoints">>
  ): Promise<MeetingNotes> {
    if (isDemoMode()) return demoStore.updateNotes(meetingId, payload);
    const res = await apiClient.patch<{ notes: MeetingNotes }>(
      `/meetings/${encodeURIComponent(meetingId)}/notes`,
      payload
    );
    return res.data.notes;
  },
};
