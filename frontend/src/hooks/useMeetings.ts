"use client";

import { useCallback, useEffect, useState } from "react";
import type { Meeting, PaginationMeta } from "@/types";
import { ApiError } from "@/services/api";
import {
  meetingService,
  type MeetingListParams,
} from "@/services/meeting.service";
import { useCapabilities } from "@/contexts/CapabilityContext";

export function useMeetings(initialParams: MeetingListParams = { page: 1, limit: 10 }) {
  const [params, setParams] = useState<MeetingListParams>(initialParams);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState<boolean>(false);
  const { reportEndpointError } = useCapabilities();

  const fetchMeetings = useCallback(
    async (overrideParams?: MeetingListParams) => {
      const activeParams = overrideParams ?? params;
      setLoading(true);
      setError(null);
      setUnavailable(false);
      try {
        const res = await meetingService.listMeetings(activeParams);
        setMeetings(res.items ?? []);
        setPagination(
          res.pagination ?? {
            page: activeParams.page ?? 1,
            limit: activeParams.limit ?? 10,
            total: res.items?.length ?? 0,
            totalPages: 1,
          }
        );
      } catch (err) {
        const apiErr = err as ApiError;
        reportEndpointError("meetings", apiErr, "/meetings");
        if (apiErr.isEndpointUnavailable || apiErr.isNetworkError) {
          setUnavailable(true);
        }
        setError(apiErr.message || "Failed to load meetings.");
        setMeetings([]);
      } finally {
        setLoading(false);
      }
    },
    [params, reportEndpointError]
  );

  useEffect(() => {
    void fetchMeetings();
  }, [fetchMeetings]);

  const updateParams = useCallback((next: Partial<MeetingListParams>) => {
    setParams((prev) => ({ ...prev, ...next }));
  }, []);

  const renameMeeting = useCallback(async (meetingId: string, title: string) => {
    const updated = await meetingService.renameMeeting(meetingId, title);
    setMeetings((prev) =>
      prev.map((m) => (m.id === meetingId ? { ...m, title: updated.title } : m))
    );
    return updated;
  }, []);

  const deleteMeeting = useCallback(async (meetingId: string) => {
    await meetingService.deleteMeeting(meetingId);
    setMeetings((prev) => prev.filter((m) => m.id !== meetingId));
  }, []);

  const retryProcessing = useCallback(async (meetingId: string) => {
    const updated = await meetingService.retryProcessing(meetingId);
    setMeetings((prev) =>
      prev.map((m) => (m.id === meetingId ? { ...m, status: updated.status } : m))
    );
    return updated;
  }, []);

  return {
    meetings,
    pagination,
    params,
    loading,
    error,
    unavailable,
    updateParams,
    refetch: fetchMeetings,
    renameMeeting,
    deleteMeeting,
    retryProcessing,
  };
}
