"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AudioWaveform,
  Calendar,
  Clock,
  Users,
  Download,
  Printer,
  ShieldAlert,
  Sparkles,
  CheckCircle2,
  ListTodo,
} from "lucide-react";
import type { PublicSharedMeeting } from "@/types";
import { sharingService } from "@/services/sharing.service";
import { ApiError } from "@/services/api";
import {
  buildMeetingMarkdown,
  downloadMarkdownFile,
  triggerPdfPrintExport,
} from "@/utils/export";
import { formatDateTime, formatDuration } from "@/utils/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EvidenceBadge } from "@/components/meetings/EvidenceBadge";
import { TranscriptViewer } from "@/components/meetings/TranscriptViewer";

export default function PublicSharedMeetingPage() {
  const params = useParams<{ shareToken: string }>();
  const shareToken = params?.shareToken || "";

  const [data, setData] = useState<PublicSharedMeeting | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeSegmentId, setActiveSegmentId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await sharingService.getPublicSharedMeeting(shareToken);
        if (mounted) setData(res);
      } catch (err) {
        const apiErr = err as ApiError;
        if (mounted) {
          setErrorMsg(
            apiErr.status === 404 || apiErr.status === 410
              ? "This shared meeting link has expired, been revoked, or does not exist."
              : apiErr.message || "Unable to load shared meeting notes."
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, [shareToken]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-6 sm:p-10">
        <div className="mx-auto max-w-4xl space-y-6">
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6">
        <div className="vinxa-glass max-w-md w-full rounded-2xl p-8 text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold">Shared Notes Unavailable</h1>
            <p className="text-sm text-muted-foreground">
              {errorMsg ||
                "This public link is no longer valid or has been revoked by the meeting owner."}
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href="/">Visit Vinxa Web</Link>
          </Button>
        </div>
      </div>
    );
  }

  const handleExportMd = () => {
    const md = buildMeetingMarkdown(
      data,
      data.allowTranscript ? data.segments : undefined
    );
    downloadMarkdownFile(data.title, md);
  };

  return (
    <div className="min-h-screen bg-background text-foreground py-8 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-6 print-container">
        <header className="no-print flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg vinxa-brand-gradient text-white">
              <AudioWaveform className="h-4 w-4" />
            </span>
            <span className="font-bold">Vinxa Web</span>
            <Badge variant="outline" className="ml-1">
              Read-Only Shared Notes
            </Badge>
          </Link>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExportMd}
              className="gap-1.5"
            >
              <Download className="h-3.5 w-3.5" />
              Export .md
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={triggerPdfPrintExport}
              className="gap-1.5"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / PDF
            </Button>
          </div>
        </header>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold">{data.title}</h1>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              {formatDateTime(data.recordedAt)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {formatDuration(data.durationSeconds)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" />
              {data.speakerCount} speakers
            </span>
          </div>
        </div>

        {/* Summary */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm leading-relaxed whitespace-pre-line">
              {data.notes.summary}
            </p>
            {data.notes.keyPoints?.length ? (
              <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
                {data.notes.keyPoints.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            ) : null}
          </CardContent>
        </Card>

        {/* Decisions */}
        {data.notes.decisions?.length ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Confirmed Decisions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.notes.decisions.map((d) => (
                <div
                  key={d.id}
                  className="rounded-xl border border-border bg-muted/30 p-4 space-y-2"
                >
                  <p className="font-semibold text-sm">{d.title}</p>
                  {d.rationale ? (
                    <p className="text-xs text-muted-foreground">{d.rationale}</p>
                  ) : null}
                  {data.allowEvidence && d.evidence?.length ? (
                    <div className="flex flex-wrap gap-2">
                      {d.evidence.map((ev, idx) => (
                        <EvidenceBadge
                          key={`${d.id}-${idx}`}
                          evidence={ev}
                          onJump={(segId) => setActiveSegmentId(segId)}
                        />
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </CardContent>
          </Card>
        ) : null}

        {/* Action Items */}
        {data.notes.actionItems?.length ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ListTodo className="h-4 w-4 text-secondary" />
                Action Items
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.notes.actionItems.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-border bg-muted/30 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-sm">{t.title}</p>
                    <Badge variant="outline">{t.status.replace("_", " ")}</Badge>
                  </div>
                  <div className="flex gap-4 text-xs text-muted-foreground">
                    <span>Owner: {t.owner || "Unassigned"}</span>
                    <span>Due: {t.dueDate || "No deadline"}</span>
                  </div>
                  {data.allowEvidence && t.evidence?.length ? (
                    <div className="flex flex-wrap gap-2">
                      {t.evidence.map((ev, idx) => (
                        <EvidenceBadge
                          key={`${t.id}-${idx}`}
                          evidence={ev}
                          onJump={(segId) => setActiveSegmentId(segId)}
                        />
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </CardContent>
          </Card>
        ) : null}

        {/* Optional Permitted Transcript */}
        {data.allowTranscript && data.segments?.length ? (
          <Card>
            <CardHeader>
              <CardTitle>Transcript</CardTitle>
            </CardHeader>
            <CardContent>
              <TranscriptViewer
                segments={data.segments}
                activeSegmentId={activeSegmentId}
              />
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
