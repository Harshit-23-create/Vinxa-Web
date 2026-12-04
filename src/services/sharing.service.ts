import type { PublicSharedMeeting, ShareConfig } from "@/types";
import { sanitizeShareToken } from "@/utils/format";
import { apiClient, publicApiClient } from "./api";
import { demoStore, isDemoMode } from "./demo.store";

export const sharingService = {
  async getShareConfig(meetingId: string): Promise<ShareConfig | null> {
    if (isDemoMode()) return demoStore.getShareConfig(meetingId);
    const res = await apiClient.get<{ share: ShareConfig | null }>(
      `/meetings/${encodeURIComponent(meetingId)}/share`
    );
    return res.data.share ?? null;
  },

  async createOrUpdateShare(
    meetingId: string,
    payload: {
      expiresAt: string | null;
      allowEvidence: boolean;
      allowTranscript: boolean;
    }
  ): Promise<ShareConfig> {
    if (isDemoMode()) return demoStore.createOrUpdateShare(meetingId, payload);
    const res = await apiClient.post<{ share: ShareConfig }>(
      `/meetings/${encodeURIComponent(meetingId)}/share`,
      payload
    );
    return res.data.share;
  },

  async revokeShare(meetingId: string): Promise<void> {
    if (isDemoMode()) {
      demoStore.revokeShare(meetingId);
      return;
    }
    await apiClient.delete(`/meetings/${encodeURIComponent(meetingId)}/share`);
  },

  async getPublicSharedMeeting(shareToken: string): Promise<PublicSharedMeeting> {
    const cleanToken = sanitizeShareToken(shareToken);
    if (!cleanToken || cleanToken.length < 8) {
      throw new Error("Invalid share link token.");
    }
    if (isDemoMode() || cleanToken === "demo-share-token") {
      const demo = demoStore.getPublicSharedMeeting(cleanToken);
      if (demo) return demo;
    }
    const res = await publicApiClient.get<{ meeting: PublicSharedMeeting }>(
      `/public/meetings/${encodeURIComponent(cleanToken)}`
    );
    return res.data.meeting;
  },
};
