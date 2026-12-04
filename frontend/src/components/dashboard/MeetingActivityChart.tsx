"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { BarChart3, Mic } from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
} from "recharts";
import type { Meeting } from "@/types";
import { useTheme } from "@/hooks/useTheme";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardEmptyState } from "./DashboardEmptyState";

export type ActivityRangeDays = 7 | 30 | 90;
type MetricMode = "meetings" | "minutes";

interface MeetingActivityChartProps {
  meetings: Meeting[];
  loading?: boolean;
  rangeDays: ActivityRangeDays;
  onRangeChange: (days: ActivityRangeDays) => void;
}

interface ChartPoint {
  dateKey: string;
  label: string;
  meetings: number;
  minutes: number;
}

export function MeetingActivityChart({
  meetings,
  loading = false,
  rangeDays,
  onRangeChange,
}: MeetingActivityChartProps) {
  const { theme } = useTheme();
  const [metric, setMetric] = useState<MetricMode>("meetings");

  const { chartData, totalInWindow, totalMinutesInWindow } = useMemo(() => {
    const now = new Date();
    const cutoff = new Date(now);
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setDate(cutoff.getDate() - (rangeDays - 1));

    const buckets = new Map<string, { meetings: number; seconds: number }>();

    for (const m of meetings) {
      const recorded = new Date(m.recordedAt || m.createdAt);
      if (Number.isNaN(recorded.getTime()) || recorded < cutoff) continue;
      const key = recorded.toISOString().slice(0, 10);
      const prev = buckets.get(key) ?? { meetings: 0, seconds: 0 };
      buckets.set(key, {
        meetings: prev.meetings + 1,
        seconds: prev.seconds + (m.durationSeconds || 0),
      });
    }

    const sortedKeys = Array.from(buckets.keys()).sort();
    const points: ChartPoint[] = sortedKeys.map((key) => {
      const entry = buckets.get(key)!;
      const d = new Date(`${key}T00:00:00`);
      return {
        dateKey: key,
        label: d.toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        }),
        meetings: entry.meetings,
        minutes: Math.round((entry.seconds / 60) * 10) / 10,
      };
    });

    const totalM = points.reduce((sum, p) => sum + p.meetings, 0);
    const totalMin = Math.round(points.reduce((sum, p) => sum + p.minutes, 0));

    return {
      chartData: points,
      totalInWindow: totalM,
      totalMinutesInWindow: totalMin,
    };
  }, [meetings, rangeDays]);

  const axisTickColor = theme === "dark" ? "#94a3b8" : "#64748b";
  const gridColor = theme === "dark" ? "rgba(148,163,184,0.12)" : "rgba(15,23,42,0.08)";
  const tooltipStyle =
    theme === "dark"
      ? {
          backgroundColor: "#0D1326",
          border: "1px solid #1E2949",
          borderRadius: "10px",
          fontSize: "12px",
          color: "#F8FAFC",
        }
      : {
          backgroundColor: "#FFFFFF",
          border: "1px solid #E2E8F0",
          borderRadius: "10px",
          fontSize: "12px",
          color: "#0F172A",
        };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 border-b border-border/60 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base font-semibold">
            Meeting Activity
          </CardTitle>
          <CardDescription className="mt-0.5">
            How often you&apos;ve been recording and for how long.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Metric toggle */}
          <div
            role="group"
            aria-label="Activity metric"
            className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 text-xs"
          >
            <button
              type="button"
              onClick={() => setMetric("meetings")}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                metric === "meetings"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Meetings
            </button>
            <button
              type="button"
              onClick={() => setMetric("minutes")}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                metric === "minutes"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Duration (min)
            </button>
          </div>

          {/* Time filter */}
          <div
            role="group"
            aria-label="Time window"
            className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 text-xs"
          >
            {([7, 30, 90] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => onRangeChange(days)}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  rangeDays === days
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {days} days
              </button>
            ))}
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-5">
        {loading ? (
          <Skeleton className="h-60 w-full rounded-xl" />
        ) : chartData.length === 0 ? (
          <DashboardEmptyState
            icon={BarChart3}
            title={`No recorded meetings in the last ${rangeDays} days`}
            description="Activity charts are derived directly from your recorded meetings. Start a meeting or switch to a wider timeframe."
            action={
              <Button asChild size="sm" className="gap-1.5">
                <Link href="/meetings/new">
                  <Mic className="h-3.5 w-3.5" />
                  Start New Meeting
                </Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-6 text-xs text-muted-foreground">
              <span>
                Meetings in period:{" "}
                <strong className="font-semibold text-foreground tabular-nums">
                  {totalInWindow}
                </strong>
              </span>
              <span>
                Total recorded:{" "}
                <strong className="font-semibold text-foreground tabular-nums">
                  {totalMinutesInWindow} min
                </strong>
              </span>
              <span>
                Active days:{" "}
                <strong className="font-semibold text-foreground tabular-nums">
                  {chartData.length}
                </strong>
              </span>
            </div>

            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {metric === "meetings" ? (
                  <BarChart
                    data={chartData}
                    margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke={gridColor}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: axisTickColor }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: axisTickColor }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <RechartsTooltip contentStyle={tooltipStyle} />
                    <Bar
                      dataKey="meetings"
                      name="Meetings"
                      fill="#7C3AED"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={44}
                    />
                  </BarChart>
                ) : (
                  <AreaChart
                    data={chartData}
                    margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="vinxaDurationFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563EB" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#2563EB" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke={gridColor}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: axisTickColor }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: axisTickColor }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <RechartsTooltip contentStyle={tooltipStyle} />
                    <Area
                      type="monotone"
                      dataKey="minutes"
                      name="Recording (min)"
                      stroke="#2563EB"
                      strokeWidth={2}
                      fill="url(#vinxaDurationFill)"
                    />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
