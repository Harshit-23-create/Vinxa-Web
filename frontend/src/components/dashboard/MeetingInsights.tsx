"use client";

import React from "react";
import Link from "next/link";
import {
  Sparkles,
  ArrowRight,
  AlertTriangle,
  Loader2,
  History,
  MessageSquareText,
} from "lucide-react";
import type { DashboardSummary, Meeting } from "@/types";
import { formatDateTime } from "@/utils/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DashboardEmptyState } from "./DashboardEmptyState";

interface MeetingInsightsProps {
  recentSummaries: DashboardSummary["recentSummaries"];
  recentMeetings: Meeting[];
}

export function MeetingInsights({
  recentSummaries,
  recentMeetings,
}: MeetingInsightsProps) {
  const activeProcessingUpdates = recentMeetings.filter(
    (m) =>
      m.status === "processing" ||
      m.status === "partial" ||
      m.status === "failed"
  );

  return (
    <section aria-label="Your Meeting Insights" className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Your Meeting Insights
          </h2>
          <p className="text-xs text-muted-foreground">
            Notes from recent calls and anything still in progress.
          </p>
        </div>
        <Button asChild variant="outline" size="sm" className="gap-1.5 w-fit">
          <Link href="/assistant">
            <MessageSquareText className="h-3.5 w-3.5 text-primary" />
            Open AI Assistant
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-primary" />
              Recent AI Summaries
            </CardTitle>
            <CardDescription className="text-xs">
              Structured summaries generated from completed meetings
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!recentSummaries.length ? (
              <DashboardEmptyState
                icon={History}
                title="No AI summaries available yet"
                description="Once recorded meetings complete AI processing, executive summaries appear here."
                action={
                  <Button asChild variant="outline" size="sm">
                    <Link href="/meetings">Go to Meeting History</Link>
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {recentSummaries.slice(0, 4).map((item) => (
                  <Link
                    key={item.meetingId}
                    href={`/meetings/${encodeURIComponent(
                      item.meetingId
                    )}?tab=ai-notes`}
                    className="group flex flex-col justify-between rounded-xl border border-border/80 bg-muted/25 p-4 transition-colors hover:border-primary/40 hover:bg-muted/45"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                          {item.meetingTitle}
                        </p>
                        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5 transition-transform group-hover:translate-x-0.5" />
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
                        {item.summary}
                      </p>
                    </div>
                    <p className="mt-3 text-[11px] text-muted-foreground/80">
                      {formatDateTime(item.recordedAt)}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="flex flex-col justify-between">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">
              Processing &amp; Assistant
            </CardTitle>
            <CardDescription className="text-xs">
              Real-time pipeline status and transcript Q&amp;A
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {activeProcessingUpdates.length > 0 ? (
              <div className="space-y-2">
                {activeProcessingUpdates.slice(0, 3).map((m) => (
                  <Link
                    key={m.id}
                    href={`/meetings/${encodeURIComponent(m.id)}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs hover:border-primary/40"
                  >
                    <span className="truncate font-medium">{m.title}</span>
                    <Badge
                      variant={
                        m.status === "processing"
                          ? "secondary"
                          : m.status === "partial"
                          ? "warning"
                          : "destructive"
                      }
                      className="shrink-0"
                    >
                      {m.status === "processing" ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <AlertTriangle className="h-3 w-3" />
                      )}
                      {m.status}
                    </Badge>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-border/80 bg-muted/25 p-3.5 text-xs text-muted-foreground">
                All recent recordings have finished processing with no pending
                queue failures.
              </div>
            )}

            <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 space-y-2.5">
              <p className="text-xs font-semibold text-foreground">
                Ask Meeting AI Assistant
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Query decisions, deadlines, and speaker quotes across your
                recorded transcripts with cited timestamps.
              </p>
              <Button asChild size="sm" variant="outline" className="w-full gap-1.5">
                <Link href="/assistant">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  Launch Assistant
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
