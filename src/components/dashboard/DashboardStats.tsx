"use client";

import React from "react";
import { Video, Clock, ListTodo, CheckSquare } from "lucide-react";
import type { DashboardSummary } from "@/types";
import { formatHumanDuration } from "@/utils/format";
import { StatCard } from "./StatCard";

interface DashboardStatsProps {
  stats: DashboardSummary["stats"];
}

export function DashboardStats({ stats }: DashboardStatsProps) {
  return (
    <section aria-label="Workspace metrics">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Meetings"
          value={stats.totalMeetings}
          description="Meetings recorded"
          icon={Video}
          tone="violet"
        />
        <StatCard
          label="Total Recording Time"
          value={formatHumanDuration(stats.totalRecordingSeconds)}
          description="Audio time captured"
          icon={Clock}
          tone="blue"
        />
        <StatCard
          label="Pending Tasks"
          value={stats.pendingTasks}
          description="Open follow-ups"
          icon={ListTodo}
          tone="amber"
        />
        <StatCard
          label="Completed Tasks"
          value={stats.completedTasks}
          description="Marked done"
          icon={CheckSquare}
          tone="emerald"
        />
      </div>
    </section>
  );
}
