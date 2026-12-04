import type {
  DashboardSummary,
  Meeting,
  MeetingDetail,
  PaginationMeta,
} from "@/types";
import { apiClient } from "./api";
import { demoStore, isDemoMode } from "./demo.store";

export interface MeetingListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface MeetingListResponse {
  items: Meeting[];
  pagination: PaginationMeta;
}

export interface CreateMeetingPayload {
  title: string;
  agenda?: string;
  language?: string;
  sourceType: "mic" | "tab" | "mic+tab";
  consentConfirmed: boolean;
}

export const meetingService = {
  async getDashboardSummary(): Promise<DashboardSummary> {
    if (isDemoMode()) return demoStore.getDashboardSummary();
    const res = await apiClient.get<DashboardSummary>("/dashboard/summary");
    return res.data;
  },

  async listMeetings(params: MeetingListParams = {}): Promise<MeetingListResponse> {
    if (isDemoMode()) return demoStore.listMeetings(params);
    const res = await apiClient.get<MeetingListResponse>("/meetings", { params });
    return res.data;
  },

  async createMeeting(payload: CreateMeetingPayload): Promise<Meeting> {
    if (isDemoMode()) return demoStore.createMeeting(payload);
    const res = await apiClient.post<{ meeting: Meeting }>("/meetings", payload);
    return res.data.meeting;
  },

  async getMeeting(meetingId: string): Promise<MeetingDetail> {
    if (isDemoMode()) {
      const m = demoStore.getMeeting(meetingId);
      if (!m) throw new Error("Demo meeting not found.");
      return m;
    }
    const res = await apiClient.get<{ meeting: MeetingDetail }>(
      `/meetings/${encodeURIComponent(meetingId)}`
    );
    return res.data.meeting;
  },

  async renameMeeting(meetingId: string, title: string): Promise<Meeting> {
    if (isDemoMode()) return demoStore.renameMeeting(meetingId, title);
    const res = await apiClient.patch<{ meeting: Meeting }>(
      `/meetings/${encodeURIComponent(meetingId)}`,
      { title }
    );
    return res.data.meeting;
  },

  async deleteMeeting(meetingId: string): Promise<void> {
    if (isDemoMode()) {
      demoStore.deleteMeeting(meetingId);
      return;
    }
    await apiClient.delete(`/meetings/${encodeURIComponent(meetingId)}`);
  },

  async stopMeeting(meetingId: string, durationSeconds: number): Promise<Meeting> {
    if (isDemoMode()) return demoStore.stopMeeting(meetingId, durationSeconds);
    const res = await apiClient.post<{ meeting: Meeting }>(
      `/meetings/${encodeURIComponent(meetingId)}/stop`,
      { durationSeconds }
    );
    return res.data.meeting;
  },

  async retryProcessing(meetingId: string): Promise<MeetingDetail> {
    if (isDemoMode()) return demoStore.retryProcessing(meetingId);
    const res = await apiClient.post<{ meeting: MeetingDetail }>(
      `/meetings/${encodeURIComponent(meetingId)}/retry-processing`
    );
    return res.data.meeting;
  },
};
