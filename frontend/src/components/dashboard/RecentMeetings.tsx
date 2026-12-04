"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Captions,
  Clock,
  FileText,
  MoreHorizontal,
  Search,
  Sparkles,
  Users,
  Video,
} from "lucide-react";
import type { Meeting } from "@/types";
import { formatDateTime, formatDuration } from "@/utils/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DashboardEmptyState } from "./DashboardEmptyState";

interface RecentMeetingsProps {
  meetings: Meeting[];
  search: string;
  onSearchChange: (val: string) => void;
  statusFilter: string;
  onStatusFilterChange: (val: string) => void;
}

export function RecentMeetings({
  meetings,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
}: RecentMeetingsProps) {
  const statusBadgeVariant = (status: Meeting["status"]) => {
    if (status === "completed") return "success";
    if (status === "processing" || status === "recording") return "secondary";
    if (status === "partial") return "warning";
    return "destructive";
  };

  return (
    <Card className="flex flex-col">
      <CardHeader className="space-y-4 border-b border-border/60 pb-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base font-semibold">
              Recent Meetings
            </CardTitle>
            <CardDescription className="mt-0.5">
              Latest recordings, processing state, and transcript access
            </CardDescription>
          </div>
          <Button asChild variant="ghost" size="sm" className="shrink-0">
            <Link href="/meetings" className="gap-1.5 text-xs font-medium">
              View All Meetings
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Filter recent meetings..."
              aria-label="Filter recent meetings"
              className="h-9 pl-8 text-xs"
            />
          </div>
          <div className="w-full sm:w-40">
            <Select
              aria-label="Filter recent meetings by status"
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
              className="h-9 text-xs"
              options={[
                { value: "all", label: "All Statuses" },
                { value: "completed", label: "Completed" },
                { value: "processing", label: "Processing" },
                { value: "recording", label: "Recording" },
                { value: "partial", label: "Partial" },
                { value: "failed", label: "Failed" },
              ]}
            />
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 p-0">
        {meetings.length === 0 ? (
          <div className="p-5">
            <DashboardEmptyState
              icon={Video}
              title="No meetings match this view"
              description="Record your first meeting in Live Meeting Studio or clear your current filter."
              action={
                <Button asChild size="sm">
                  <Link href="/meetings/new">Start New Meeting</Link>
                </Button>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-border/70">
            {meetings.map((meeting) => (
              <div
                key={meeting.id}
                className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-muted/35 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/meetings/${encodeURIComponent(meeting.id)}`}
                      className="text-sm font-semibold text-foreground hover:text-primary transition-colors truncate"
                    >
                      {meeting.title}
                    </Link>
                    <Badge variant={statusBadgeVariant(meeting.status)}>
                      {meeting.status}
                    </Badge>
                    <Badge
                      variant={meeting.hasNotes ? "outline" : "warning"}
                      className="text-[11px]"
                    >
                      <FileText className="h-3 w-3" />
                      {meeting.hasNotes ? "AI Notes" : "No Notes"}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {formatDateTime(meeting.recordedAt)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Clock className="h-3 w-3" />
                      {formatDuration(meeting.durationSeconds)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {meeting.speakerCount} speakers
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {meeting.hasTranscript ? (
                    <Button asChild variant="ghost" size="sm" className="h-8 px-2.5 text-xs">
                      <Link
                        href={`/meetings/${encodeURIComponent(meeting.id)}?tab=transcript`}
                        className="gap-1"
                      >
                        <Captions className="h-3.5 w-3.5" />
                        Transcript
                      </Link>
                    </Button>
                  ) : null}
                  {meeting.hasNotes ? (
                    <Button asChild variant="ghost" size="sm" className="h-8 px-2.5 text-xs">
                      <Link
                        href={`/meetings/${encodeURIComponent(meeting.id)}?tab=ai-notes`}
                        className="gap-1"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        AI Notes
                      </Link>
                    </Button>
                  ) : null}
                  <Button asChild variant="outline" size="sm" className="h-8 px-3 text-xs">
                    <Link href={`/meetings/${encodeURIComponent(meeting.id)}`}>
                      Open
                    </Link>
                  </Button>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        aria-label={`More options for ${meeting.title}`}
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <Link href={`/meetings/${encodeURIComponent(meeting.id)}`}>
                          <FileText className="h-4 w-4" />
                          Open Meeting Details
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link
                          href={`/assistant?meetingId=${encodeURIComponent(
                            meeting.id
                          )}`}
                        >
                          <Sparkles className="h-4 w-4" />
                          Ask AI Assistant
                        </Link>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
