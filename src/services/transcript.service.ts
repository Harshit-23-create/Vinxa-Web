import type { HighlightItem, MeetingNotes, TranscriptSegment } from "@/types";
import { apiClient } from "./api";
import { demoStore, isDemoMode } from "./demo.store";

export interface TranscriptResponse {
  segments: TranscriptSegment[];
  speakers: string[];
}

export const transcriptService = {
  async getTranscript(
    meetingId: string,
    filters?: { speaker?: string; q?: string }
  ): Promise<TranscriptResponse> {
    if (isDemoMode()) return demoStore.getTranscript(meetingId);
    const res = await apiClient.get<TranscriptResponse>(
      `/meetings/${encodeURIComponent(meetingId)}/transcript`,
      { params: filters }
    );
    return res.data;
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
    const res = await apiClient.post<{ highlight: HighlightItem }>(
      `/meetings/${encodeURIComponent(meetingId)}/highlights`,
      payload
    );
    return res.data.highlight;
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
