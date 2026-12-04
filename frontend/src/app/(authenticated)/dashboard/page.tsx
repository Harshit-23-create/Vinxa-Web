"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { DashboardSummary, Meeting, TaskItem } from "@/types";
import { useAuth } from "@/hooks/useAuth";
import { useCapabilities } from "@/contexts/CapabilityContext";
import { useToast } from "@/contexts/ToastContext";
import { ApiError } from "@/services/api";
import { meetingService } from "@/services/meeting.service";
import { taskService } from "@/services/task.service";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { CapabilityBanner } from "@/components/ui/capability-banner";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { DashboardStats } from "@/components/dashboard/DashboardStats";
import {
  MeetingActivityChart,
  type ActivityRangeDays,
} from "@/components/dashboard/MeetingActivityChart";
import { RecentMeetings } from "@/components/dashboard/RecentMeetings";
import { PendingActionItems } from "@/components/dashboard/PendingActionItems";
import { MeetingInsights } from "@/components/dashboard/MeetingInsights";
import { QuickAccess } from "@/components/dashboard/QuickAccess";

export default function DashboardPage() {
  const { user, isDemoSession } = useAuth();
  const { reportEndpointError } = useCapabilities();
  const { toast } = useToast();

  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState<boolean>(false);

  const [activityMeetings, setActivityMeetings] = useState<Meeting[]>([]);
  const [activityLoading, setActivityLoading] = useState<boolean>(true);
  const [rangeDays, setRangeDays] = useState<ActivityRangeDays>(30);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnavailable(false);
    try {
      const summary = await meetingService.getDashboardSummary();
      setData(summary);
    } catch (err) {
      const apiErr = err as ApiError;
      reportEndpointError("dashboard", apiErr, "/dashboard/summary");
      if (apiErr.isEndpointUnavailable || apiErr.isNetworkError) {
        setUnavailable(true);
      }
      setError(apiErr.message || "Unable to load dashboard summary.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [reportEndpointError]);

  const loadActivityRange = useCallback(
    async (days: ActivityRangeDays, fallbackMeetings: Meeting[]) => {
      setActivityLoading(true);
      try {
        const from = new Date();
        from.setDate(from.getDate() - (days - 1));
        const res = await meetingService.listMeetings({
          page: 1,
          limit: 100,
          dateFrom: from.toISOString().slice(0, 10),
        });
        setActivityMeetings(res.items ?? []);
      } catch {
        // Fallback strictly to real meetings already returned by /dashboard/summary
        setActivityMeetings(fallbackMeetings);
      } finally {
        setActivityLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!data) return;
    void loadActivityRange(rangeDays, data.recentMeetings ?? []);
  }, [data, rangeDays, loadActivityRange]);

  const filteredMeetings = useMemo(() => {
    if (!data?.recentMeetings) return [];
    const q = search.trim().toLowerCase();
    return data.recentMeetings.filter((m) => {
      const matchSearch = !q || m.title.toLowerCase().includes(q);
      const matchStatus = statusFilter === "all" || m.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [data, search, statusFilter]);

  const filteredTasks = useMemo(() => {
    if (!data?.pendingTasksList) return [];
    const q = search.trim().toLowerCase();
    return data.pendingTasksList.filter((t) => {
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        (t.owner || "").toLowerCase().includes(q)
      );
    });
  }, [data, search]);

  const latestNotesMeetingId = useMemo(() => {
    return (
      data?.recentMeetings?.find((m) => m.hasNotes)?.id ||
      data?.recentSummaries?.[0]?.meetingId
    );
  }, [data]);

  const handleToggleTaskComplete = async (task: TaskItem) => {
    const nextStatus = task.status === "completed" ? "pending" : "completed";
    try {
      const updated = await taskService.updateTask(task.id, {
        status: nextStatus,
      });
      setData((prev) => {
        if (!prev) return prev;
        const delta = nextStatus === "completed" ? 1 : -1;
        return {
          ...prev,
          stats: {
            ...prev.stats,
            pendingTasks: Math.max(0, prev.stats.pendingTasks - delta),
            completedTasks: Math.max(0, prev.stats.completedTasks + delta),
          },
          pendingTasksList: prev.pendingTasksList.map((t) =>
            t.id === task.id ? updated : t
          ),
        };
      });
      toast({
        variant: "success",
        title:
          nextStatus === "completed" ? "Action item completed" : "Task reopened",
      });
    } catch (err) {
      const apiErr = err as ApiError;
      toast({
        variant: "error",
        title: "Could not update task",
        description: apiErr.message,
      });
    }
  };

  return (
    <div className="space-y-6">
      <DashboardHeader
        userName={user?.name}
        isDemoSession={isDemoSession}
      />

      <CapabilityBanner capability="dashboard" featureLabel="Dashboard Overview" />

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
          </div>
          <Skeleton className="h-72 rounded-2xl" />
          <div className="grid gap-6 lg:grid-cols-3">
            <Skeleton className="h-80 rounded-2xl lg:col-span-2" />
            <Skeleton className="h-80 rounded-2xl" />
          </div>
        </div>
      ) : error ? (
        <ErrorState
          unavailable={unavailable}
          message={error}
          onRetry={() => void loadDashboard()}
        />
      ) : data ? (
        <>
          <DashboardStats stats={data.stats} />

          <QuickAccess latestNotesMeetingId={latestNotesMeetingId} />

          <MeetingActivityChart
            meetings={activityMeetings}
            loading={activityLoading}
            rangeDays={rangeDays}
            onRangeChange={setRangeDays}
          />

          <div className="grid gap-6 lg:grid-cols-3 items-start">
            <div className="lg:col-span-2">
              <RecentMeetings
                meetings={filteredMeetings}
                search={search}
                onSearchChange={setSearch}
                statusFilter={statusFilter}
                onStatusFilterChange={setStatusFilter}
              />
            </div>

            <PendingActionItems
              tasks={filteredTasks}
              onToggleComplete={handleToggleTaskComplete}
            />
          </div>

          <MeetingInsights
            recentSummaries={data.recentSummaries ?? []}
            recentMeetings={data.recentMeetings ?? []}
          />
        </>
      ) : null}
    </div>
  );
}
