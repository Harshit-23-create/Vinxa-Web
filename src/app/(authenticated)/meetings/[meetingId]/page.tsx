"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Users,
  Copy,
  Download,
  Printer,
  Share2,
  RotateCw,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Bookmark,
  Pencil,
  Save,
} from "lucide-react";
import type { MeetingDetail, TranscriptSegment } from "@/types";
import { meetingService } from "@/services/meeting.service";
import { transcriptService } from "@/services/transcript.service";
import { ApiError } from "@/services/api";
import { useCapabilities } from "@/contexts/CapabilityContext";
import { useToast } from "@/contexts/ToastContext";
import {
  buildMeetingMarkdown,
  downloadMarkdownFile,
  triggerPdfPrintExport,
} from "@/utils/export";
import { formatDateTime, formatDuration, formatTimestamp } from "@/utils/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { EvidenceBadge } from "@/components/meetings/EvidenceBadge";
import { TranscriptViewer } from "@/components/meetings/TranscriptViewer";
import { ShareModal } from "@/components/meetings/ShareModal";

export default function MeetingDetailPage() {
  const params = useParams<{ meetingId: string }>();
  const searchParams = useSearchParams();
  const meetingId = params?.meetingId || "";
  const { toast } = useToast();
  const { reportEndpointError } = useCapabilities();

  const [meeting, setMeeting] = useState<MeetingDetail | null>(null);
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  const [activeTab, setActiveTab] = useState<string>("overview");
  const [activeSegmentId, setActiveSegmentId] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const [editingSummary, setEditingSummary] = useState(false);
  const [summaryDraft, setSummaryDraft] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);

  const loadData = useCallback(async () => {
    if (!meetingId) return;
    setLoading(true);
    setError(null);
    setUnavailable(false);
    try {
      const [detail, transcriptRes] = await Promise.all([
        meetingService.getMeeting(meetingId),
        transcriptService.getTranscript(meetingId).catch(() => ({
          segments: [],
          speakers: [],
        })),
      ]);
      setMeeting(detail);
      setSegments(transcriptRes.segments ?? []);
      setSummaryDraft(detail.notes?.summary || "");
    } catch (err) {
      const apiErr = err as ApiError;
      reportEndpointError("aiNotes", apiErr, `/meetings/${meetingId}`);
      if (apiErr.isEndpointUnavailable || apiErr.isNetworkError) {
        setUnavailable(true);
      }
      setError(apiErr.message || "Unable to load meeting details.");
    } finally {
      setLoading(false);
    }
  }, [meetingId, reportEndpointError]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Support deep linking to a specific tab (?tab=transcript|ai-notes|...) or segment (?segment=...)
  useEffect(() => {
    const segParam = searchParams.get("segment");
    const tabParam = searchParams.get("tab");
    if (segParam) {
      setActiveTab("transcript");
      setActiveSegmentId(segParam);
      return;
    }
    if (
      tabParam &&
      [
        "overview",
        "transcript",
        "ai-notes",
        "decisions",
        "action-items",
        "highlights",
      ].includes(tabParam)
    ) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const jumpToSegment = (segmentId: string) => {
    setActiveTab("transcript");
    setActiveSegmentId(segmentId);
  };

  const handleCopyNotes = async () => {
    if (!meeting) return;
    const md = buildMeetingMarkdown(meeting, segments);
    try {
      await navigator.clipboard.writeText(md);
      toast({
        variant: "success",
        title: "Meeting notes copied",
        description: "Formatted Markdown copied to clipboard.",
      });
    } catch {
      toast({ variant: "error", title: "Unable to copy to clipboard" });
    }
  };

  const handleExportMarkdown = () => {
    if (!meeting) return;
    const md = buildMeetingMarkdown(meeting, segments);
    downloadMarkdownFile(meeting.title, md);
  };

  const handleRetryProcessing = async () => {
    if (!meeting) return;
    setRetrying(true);
    try {
      const updated = await meetingService.retryProcessing(meeting.id);
      setMeeting(updated);
      toast({
        variant: "info",
        title: "AI processing restarted",
      });
    } catch (err) {
      const apiErr = err as ApiError;
      toast({
        variant: "error",
        title: "Retry failed",
        description: apiErr.message,
      });
    } finally {
      setRetrying(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!meeting?.notes?.editable) return;
    setSavingNotes(true);
    try {
      const updatedNotes = await transcriptService.updateNotes(meeting.id, {
        summary: summaryDraft,
      });
      setMeeting((prev) => (prev ? { ...prev, notes: updatedNotes } : prev));
      setEditingSummary(false);
      toast({ variant: "success", title: "Meeting notes updated" });
    } catch (err) {
      const apiErr = err as ApiError;
      toast({
        variant: "error",
        title: "Could not save notes",
        description: apiErr.message,
      });
    } finally {
      setSavingNotes(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  if (error || !meeting) {
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm">
          <Link href="/meetings" className="gap-1.5">
            <ArrowLeft className="h-4 w-4" /> Back to Meeting History
          </Link>
        </Button>
        <ErrorState
          unavailable={unavailable}
          message={error || "Meeting could not be found."}
          onRetry={() => void loadData()}
        />
      </div>
    );
  }

  const notes = meeting.notes;

  return (
    <div className="space-y-6 print-container">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <Button asChild variant="ghost" size="sm" className="no-print -ml-2">
            <Link href="/meetings" className="gap-1.5 text-muted-foreground">
              <ArrowLeft className="h-4 w-4" />
              Meeting History
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {meeting.title}
            </h1>
            <Badge
              variant={
                meeting.status === "completed"
                  ? "success"
                  : meeting.status === "processing"
                  ? "secondary"
                  : meeting.status === "partial"
                  ? "warning"
                  : "destructive"
              }
            >
              {meeting.status}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              {formatDateTime(meeting.recordedAt)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {formatDuration(meeting.durationSeconds)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" />
              {meeting.speakerCount} speakers
            </span>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleCopyNotes()}
            className="gap-1.5"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Notes
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportMarkdown}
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
            Export PDF
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setShareOpen(true)}
            className="gap-1.5"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share
          </Button>
        </div>
      </div>

      {/* Processing / Partial / Failed status banner */}
      {(meeting.status === "processing" ||
        meeting.status === "partial" ||
        meeting.status === "failed" ||
        notes?.status === "processing" ||
        notes?.status === "partial" ||
        notes?.status === "failed") && (
        <div
          role="status"
          className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                {meeting.status === "processing"
                  ? "AI notes are currently processing"
                  : meeting.status === "partial"
                  ? "Partial AI processing completed"
                  : "AI processing failed"}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {meeting.errorMessage ||
                  notes?.errorMessage ||
                  "Refresh shortly or retry AI processing if supported by the backend."}
              </p>
            </div>
          </div>
          {(meeting.canRetryProcessing ||
            meeting.status === "failed" ||
            meeting.status === "partial") && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={retrying}
              onClick={() => void handleRetryProcessing()}
              className="gap-1.5 shrink-0"
            >
              <RotateCw className="h-3.5 w-3.5" />
              {retrying ? "Retrying..." : "Retry AI Processing"}
            </Button>
          )}
        </div>
      )}

      {/* 6 Required Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="no-print">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="transcript">
            Transcript ({segments.length})
          </TabsTrigger>
          <TabsTrigger value="ai-notes">AI Notes</TabsTrigger>
          <TabsTrigger value="decisions">
            Decisions ({notes?.decisions?.length ?? 0})
          </TabsTrigger>
          <TabsTrigger value="action-items">
            Action Items ({notes?.actionItems?.length ?? 0})
          </TabsTrigger>
          <TabsTrigger value="highlights">
            Highlights ({notes?.highlights?.length ?? 0})
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  Executive Summary
                </CardTitle>
                {meeting.agenda ? (
                  <CardDescription>Agenda: {meeting.agenda}</CardDescription>
                ) : null}
              </CardHeader>
              <CardContent className="space-y-4">
                {notes?.summary ? (
                  <p className="text-sm leading-relaxed whitespace-pre-line">
                    {notes.summary}
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Summary is not available yet for this meeting.
                  </p>
                )}

                {notes?.unresolvedQuestions?.length ? (
                  <div className="pt-4 border-t border-border space-y-2.5">
                    <h4 className="text-sm font-semibold flex items-center gap-1.5">
                      <HelpCircle className="h-4 w-4 text-amber-400" />
                      Unresolved Questions
                    </h4>
                    <ul className="space-y-2">
                      {notes.unresolvedQuestions.map((q) => (
                        <li
                          key={q.id}
                          className="rounded-xl border border-border bg-muted/30 p-3 text-sm space-y-2"
                        >
                          <p>{q.question}</p>
                          {q.evidence?.length ? (
                            <div className="flex flex-wrap gap-2">
                              {q.evidence.map((ev, i) => (
                                <EvidenceBadge
                                  key={`${q.id}-${i}`}
                                  evidence={ev}
                                  onJump={jumpToSegment}
                                />
                              ))}
                            </div>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Meeting Metadata</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Language</span>
                  <span className="font-medium">{meeting.language || "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Audio Source</span>
                  <span className="font-medium">
                    {meeting.sourceType || "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Decisions</span>
                  <span className="font-medium">
                    {notes?.decisions?.length ?? 0}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Action Items</span>
                  <span className="font-medium">
                    {notes?.actionItems?.length ?? 0}
                  </span>
                </div>
                <div className="pt-3 border-t border-border">
                  <Button asChild variant="outline" size="sm" className="w-full">
                    <Link
                      href={`/assistant?meetingId=${encodeURIComponent(
                        meeting.id
                      )}`}
                    >
                      Ask AI Assistant About This Meeting
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Transcript Tab */}
        <TabsContent value="transcript">
          <TranscriptViewer
            segments={segments}
            activeSegmentId={activeSegmentId}
          />
        </TabsContent>

        {/* AI Notes Tab */}
        <TabsContent value="ai-notes" className="space-y-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Structured AI Notes</CardTitle>
                <CardDescription>
                  Generated summary and key takeaways
                </CardDescription>
              </div>
              {notes?.editable && !editingSummary ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingSummary(true)}
                  className="gap-1.5 no-print"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Summary
                </Button>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-5">
              {editingSummary ? (
                <div className="space-y-3">
                  <Textarea
                    value={summaryDraft}
                    onChange={(e) => setSummaryDraft(e.target.value)}
                    rows={6}
                  />
                  <div className="flex gap-2 justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingSummary(false);
                        setSummaryDraft(notes?.summary || "");
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={savingNotes}
                      onClick={() => void handleSaveNotes()}
                      className="gap-1.5"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {savingNotes ? "Saving..." : "Save Notes"}
                    </Button>
                  </div>
                </div>
              ) : notes?.summary ? (
                <p className="text-sm leading-relaxed whitespace-pre-line">
                  {notes.summary}
                </p>
              ) : (
                <EmptyState
                  icon={Sparkles}
                  title="AI Notes Unavailable"
                  description="No structured notes have been produced for this meeting yet."
                />
              )}

              {notes?.keyPoints?.length ? (
                <div className="space-y-2 pt-3 border-t border-border">
                  <h4 className="text-sm font-semibold">Key Points</h4>
                  <ul className="list-disc pl-5 space-y-1.5 text-sm text-muted-foreground">
                    {notes.keyPoints.map((pt, idx) => (
                      <li key={idx}>{pt}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Decisions Tab */}
        <TabsContent value="decisions">
          {!notes?.decisions?.length ? (
            <EmptyState
              icon={CheckCircle2}
              title="No confirmed decisions extracted"
              description="Decisions with transcript evidence will appear here once identified."
            />
          ) : (
            <div className="space-y-3">
              {notes.decisions.map((decision) => (
                <Card key={decision.id}>
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-base">
                        {decision.title}
                      </h3>
                      {decision.confirmedBy ? (
                        <Badge variant="success">
                          Confirmed by {decision.confirmedBy}
                        </Badge>
                      ) : null}
                    </div>
                    {decision.rationale ? (
                      <p className="text-sm text-muted-foreground">
                        {decision.rationale}
                      </p>
                    ) : null}
                    {decision.evidence?.length ? (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {decision.evidence.map((ev, idx) => (
                          <EvidenceBadge
                            key={`${decision.id}-ev-${idx}`}
                            evidence={ev}
                            onJump={jumpToSegment}
                          />
                        ))}
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Action Items Tab */}
        <TabsContent value="action-items">
          {!notes?.actionItems?.length ? (
            <EmptyState
              icon={CheckCircle2}
              title="No action items extracted"
              description="Action items with owners and deadlines will appear here."
            />
          ) : (
            <div className="space-y-3">
              {notes.actionItems.map((task) => (
                <Card key={task.id}>
                  <CardContent className="p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-base">{task.title}</h3>
                        {task.description ? (
                          <p className="text-sm text-muted-foreground mt-1">
                            {task.description}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            task.status === "completed" ? "success" : "warning"
                          }
                        >
                          {task.status.replace("_", " ")}
                        </Badge>
                        <Badge variant="outline">{task.priority}</Badge>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                      <span>Owner: {task.owner || "Unassigned"}</span>
                      <span>Due: {task.dueDate || "No deadline"}</span>
                    </div>
                    {task.evidence?.length ? (
                      <div className="flex flex-wrap gap-2">
                        {task.evidence.map((ev, idx) => (
                          <EvidenceBadge
                            key={`${task.id}-ev-${idx}`}
                            evidence={ev}
                            onJump={jumpToSegment}
                          />
                        ))}
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Highlights Tab */}
        <TabsContent value="highlights">
          {!notes?.highlights?.length ? (
            <EmptyState
              icon={Bookmark}
              title="No highlights marked"
              description="Live highlights marked during recording or extracted by AI will appear here."
            />
          ) : (
            <div className="space-y-3">
              {notes.highlights.map((h) => (
                <Card key={h.id}>
                  <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant="default" className="font-mono">
                          {formatTimestamp(h.timestampSeconds)}
                        </Badge>
                        <span className="font-semibold text-sm">{h.label}</span>
                      </div>
                      {h.note ? (
                        <p className="text-xs text-muted-foreground mt-1.5">
                          {h.note}
                        </p>
                      ) : null}
                    </div>
                    {h.segmentId ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => jumpToSegment(h.segmentId!)}
                      >
                        Jump to Transcript
                      </Button>
                    ) : null}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <ShareModal
        meetingId={meeting.id}
        open={shareOpen}
        onOpenChange={setShareOpen}
      />
    </div>
  );
}
