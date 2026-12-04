"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Mic,
  MonitorSpeaker,
  Play,
  Pause,
  Square,
  ShieldAlert,
  AlertTriangle,
  Clock,
  CheckCircle2,
} from "lucide-react";
import type { HighlightItem, TranscriptSegment } from "@/types";
import { SUPPORTED_LANGUAGES } from "@/constants/config";
import {
  clearInterruptedRecording,
  readInterruptedRecording,
  useRecording,
  type InterruptedRecordingSnapshot,
} from "@/hooks/useRecording";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useTranscript } from "@/hooks/useTranscript";
import { useCapabilities } from "@/contexts/CapabilityContext";
import { useToast } from "@/contexts/ToastContext";
import { ApiError } from "@/services/api";
import { meetingService } from "@/services/meeting.service";
import { transcriptService } from "@/services/transcript.service";
import { formatDuration } from "@/utils/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CapabilityBanner } from "@/components/ui/capability-banner";
import { AudioDeviceSelector } from "@/components/studio/AudioDeviceSelector";
import { WaveformMeter } from "@/components/studio/WaveformMeter";
import { LiveTranscriptPanel } from "@/components/studio/LiveTranscriptPanel";

export default function LiveMeetingStudioPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { capabilities, reportEndpointError } = useCapabilities();

  const [title, setTitle] = useState("");
  const [agenda, setAgenda] = useState("");
  const [language, setLanguage] = useState("en-US");
  const [micEnabled, setMicEnabled] = useState(true);
  const [tabEnabled, setTabEnabled] = useState(false);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [activeMeetingId, setActiveMeetingId] = useState<string | null>(null);
  const [highlights, setHighlights] = useState<HighlightItem[]>([]);
  const [starting, setStarting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [interruptedWarning, setInterruptedWarning] =
    useState<InterruptedRecordingSnapshot | null>(null);

  const recording = useRecording();
  const transcript = useTranscript();

  const ws = useWebSocket({
    onInterimTranscript: (payload) => {
      transcript.applyInterim(payload);
    },
    onFinalTranscript: (payload) => {
      transcript.applyFinal(payload);
    },
    onHighlightCreated: (payload) => {
      setHighlights((prev) =>
        prev.some((h) => h.id === payload.id)
          ? prev
          : [
              ...prev,
              {
                id: payload.id,
                timestampSeconds: payload.timestampSeconds,
                label: payload.label,
                segmentId: payload.segmentId,
              },
            ]
      );
      if (payload.segmentId) {
        transcript.markSegmentHighlighted(payload.segmentId);
      }
    },
    onServerError: (payload) => {
      toast({
        variant: "warning",
        title: "Transcription stream notice",
        description: payload.message,
      });
    },
  });

  useEffect(() => {
    setInterruptedWarning(readInterruptedRecording());
  }, []);

  const isSessionRunning =
    recording.status === "recording" || recording.status === "paused";

  // Warn user before leaving page during active or paused recording
  useEffect(() => {
    if (!isSessionRunning) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isSessionRunning]);

  const handleStart = async () => {
    setFormError(null);
    recording.clearErrors();

    if (title.trim().length < 2) {
      setFormError("Enter a meeting title (at least 2 characters) before starting.");
      return;
    }
    if (!micEnabled && !tabEnabled) {
      setFormError("Enable at least one audio source (Microphone or Browser Tab).");
      return;
    }
    if (!consentConfirmed) {
      setFormError(
        "Confirm participant recording consent before capturing meeting audio."
      );
      return;
    }

    setStarting(true);
    try {
      const sourceType =
        micEnabled && tabEnabled ? "mic+tab" : tabEnabled ? "tab" : "mic";

      const created = await meetingService.createMeeting({
        title: title.trim(),
        agenda: agenda.trim() || undefined,
        language,
        sourceType,
        consentConfirmed: true,
      });

      setActiveMeetingId(created.id);
      transcript.clearTranscript();
      setHighlights([]);
      clearInterruptedRecording();
      setInterruptedWarning(null);

      ws.connect(created.id, {
        language,
        sources: { mic: micEnabled, tab: tabEnabled },
      });

      const started = await recording.startRecording({
        meetingId: created.id,
        title: created.title,
        micEnabled,
        tabEnabled,
        micDeviceId: recording.selectedMicId || undefined,
        onAudioChunk: async (blob, seq, source) => {
          const buffer = await blob.arrayBuffer();
          ws.emit("audio:chunk", {
            meetingId: created.id,
            seq,
            mimeType: blob.type || "audio/webm",
            source,
            timestampMs: Date.now(),
            data: buffer,
          });
        },
        onInterrupted: (reason) => {
          toast({
            variant: "warning",
            title: "Audio input interrupted",
            description: reason,
          });
        },
      });

      if (!started) {
        ws.disconnect();
      } else {
        toast({
          variant: "success",
          title: "Recording started",
          description: `Live session active for "${created.title}".`,
        });
      }
    } catch (err) {
      const apiErr = err as ApiError;
      reportEndpointError("recording", apiErr, "/meetings");
      setFormError(
        apiErr.message || "Unable to create meeting session on the backend."
      );
    } finally {
      setStarting(false);
    }
  };

  const handlePauseResume = () => {
    if (!activeMeetingId) return;
    if (recording.status === "recording") {
      recording.pauseRecording();
      ws.emit("meeting:pause", {
        meetingId: activeMeetingId,
        elapsedSeconds: recording.elapsedSeconds,
      });
    } else if (recording.status === "paused") {
      recording.resumeRecording();
      ws.emit("meeting:resume", {
        meetingId: activeMeetingId,
        elapsedSeconds: recording.elapsedSeconds,
      });
    }
  };

  const handleStop = async () => {
    const duration = recording.stopRecording();
    const meetingId = activeMeetingId;
    if (!meetingId) return;

    ws.emit("meeting:stop", {
      meetingId,
      durationSeconds: duration,
    });
    ws.disconnect();

    try {
      await meetingService.stopMeeting(meetingId, duration);
      toast({
        variant: "success",
        title: "Meeting stopped",
        description: "Redirecting to meeting notes and transcript...",
      });
      router.push(`/meetings/${encodeURIComponent(meetingId)}`);
    } catch (err) {
      const apiErr = err as ApiError;
      toast({
        variant: "warning",
        title: "Recording stopped locally",
        description:
          apiErr.message ||
          "Could not confirm stop on backend; check Meeting History.",
      });
      router.push(`/meetings/${encodeURIComponent(meetingId)}`);
    }
  };

  const handleHighlightNow = async () => {
    if (!activeMeetingId) return;
    const ts = recording.elapsedSeconds;
    ws.emit("meeting:highlight", {
      meetingId: activeMeetingId,
      timestampSeconds: ts,
      label: "Key Moment",
    });
    try {
      const created = await transcriptService.addHighlight(activeMeetingId, {
        timestampSeconds: ts,
        label: "Key Moment",
      });
      setHighlights((prev) =>
        prev.some((h) => h.id === created.id) ? prev : [...prev, created]
      );
    } catch (err) {
      const apiErr = err as ApiError;
      reportEndpointError("highlights", apiErr, "/meetings/:id/highlights");
      toast({
        variant: "warning",
        title: "Highlight unavailable",
        description: apiErr.message,
      });
    }
  };

  const handleHighlightSegment = async (segment: TranscriptSegment) => {
    if (!activeMeetingId) return;
    try {
      const created = await transcriptService.addHighlight(activeMeetingId, {
        segmentId: segment.id,
        timestampSeconds: segment.startTime,
        label: `${segment.speaker} highlight`,
      });
      transcript.markSegmentHighlighted(segment.id);
      setHighlights((prev) =>
        prev.some((h) => h.id === created.id) ? prev : [...prev, created]
      );
    } catch (err) {
      const apiErr = err as ApiError;
      toast({
        variant: "error",
        title: "Could not save highlight",
        description: apiErr.message,
      });
    }
  };

  const highlightsSupported =
    capabilities.highlights?.status !== "unavailable";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Live Meeting Studio
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Configure microphone and browser tab audio, confirm consent, and
            stream live transcription.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge
            variant={
              recording.status === "recording"
                ? "destructive"
                : recording.status === "paused"
                ? "warning"
                : "outline"
            }
            className="px-3 py-1 text-xs font-mono"
          >
            <Clock className="h-3.5 w-3.5" />
            {formatDuration(recording.elapsedSeconds)}
          </Badge>
        </div>
      </div>

      <CapabilityBanner
        capability="recording"
        featureLabel="Live Meeting Recording"
      />

      {/* Interrupted recording recovery banner */}
      {interruptedWarning && !isSessionRunning ? (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                Interrupted Recording Detected: &ldquo;{interruptedWarning.title}&rdquo;
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Recorded up to {formatDuration(interruptedWarning.elapsedSeconds)}{" "}
                before the page closed or reloaded.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button asChild size="sm" variant="outline">
              <Link
                href={`/meetings/${encodeURIComponent(
                  interruptedWarning.meetingId
                )}`}
              >
                Inspect Meeting
              </Link>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                clearInterruptedRecording();
                setInterruptedWarning(null);
              }}
            >
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}

      {/* Studio Split Layout */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left Panel: Setup, Sources, Controls, Waveform */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Recording Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {formError || recording.deviceError ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-400"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{formError || recording.deviceError}</span>
              </div>
            ) : null}

            {recording.tabWarning ? (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-300"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{recording.tabWarning}</span>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="meeting-title">Meeting Title *</Label>
              <Input
                id="meeting-title"
                value={title}
                disabled={isSessionRunning}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Q3 Architecture & Pricing Review"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="meeting-agenda">Optional Agenda</Label>
              <Textarea
                id="meeting-agenda"
                value={agenda}
                disabled={isSessionRunning}
                onChange={(e) => setAgenda(e.target.value)}
                placeholder="Topics, attendees, or goals for AI context..."
                rows={3}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="meeting-language">Transcription Language</Label>
              <Select
                id="meeting-language"
                value={language}
                disabled={isSessionRunning}
                onChange={(e) => setLanguage(e.target.value)}
                options={SUPPORTED_LANGUAGES.map((l) => ({
                  value: l.code,
                  label: l.label,
                }))}
              />
            </div>

            {/* Separate Mic & Tab Source Controls */}
            <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Audio Sources
              </p>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Mic className="h-4 w-4 text-primary" />
                  <div>
                    <p className="text-sm font-medium">Local Microphone</p>
                    <p className="text-xs text-muted-foreground">
                      Capture your voice via getUserMedia
                    </p>
                  </div>
                </div>
                <Switch
                  aria-label="Enable microphone capture"
                  checked={micEnabled}
                  disabled={isSessionRunning}
                  onCheckedChange={setMicEnabled}
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <MonitorSpeaker className="h-4 w-4 text-secondary" />
                  <div>
                    <p className="text-sm font-medium">Shared Browser Tab</p>
                    <p className="text-xs text-muted-foreground">
                      Capture remote call audio via getDisplayMedia
                    </p>
                  </div>
                </div>
                <Switch
                  aria-label="Enable shared browser tab audio capture"
                  checked={tabEnabled}
                  disabled={isSessionRunning}
                  onCheckedChange={setTabEnabled}
                />
              </div>

              {tabEnabled ? (
                <p className="rounded-lg bg-secondary/10 px-3 py-2 text-[11px] text-secondary">
                  Tip: Choose a Chrome/Edge tab and check{" "}
                  <strong>&ldquo;Share tab audio&rdquo;</strong> in the browser
                  picker. Window/screen capture may not expose tab audio on all
                  platforms.
                </p>
              ) : null}
            </div>

            {micEnabled ? (
              <AudioDeviceSelector
                devices={recording.devices}
                selectedMicId={recording.selectedMicId}
                onSelectMic={recording.setSelectedMicId}
                micPermission={recording.micPermission}
                disabled={isSessionRunning}
                onRefresh={() => void recording.refreshDevices()}
                onTestMic={() => void recording.requestMicTest()}
              />
            ) : null}

            {/* Live Waveform & Level Meter */}
            <WaveformMeter
              bars={recording.waveformBars}
              level={recording.audioLevel}
              active={isSessionRunning}
              paused={recording.status === "paused"}
            />

            {/* Consent Confirmation */}
            <label className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/30 p-3.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={consentConfirmed}
                disabled={isSessionRunning}
                onChange={(e) => setConsentConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-border accent-primary"
              />
              <span className="text-muted-foreground leading-relaxed">
                <strong className="text-foreground">
                  Recording Consent Confirmed:
                </strong>{" "}
                All meeting participants have been notified and consent to live
                audio transcription.
              </span>
            </label>

            {/* Active source badges */}
            {isSessionRunning ? (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {recording.micActive ? (
                  <Badge variant="success">
                    <CheckCircle2 className="h-3 w-3" /> Mic Active
                  </Badge>
                ) : null}
                {recording.tabActive ? (
                  <Badge variant="success">
                    <CheckCircle2 className="h-3 w-3" /> Tab Audio Active
                  </Badge>
                ) : null}
              </div>
            ) : null}

            {/* Recording Controls */}
            <div className="flex flex-wrap gap-2.5 pt-1">
              {!isSessionRunning ? (
                <Button
                  type="button"
                  size="lg"
                  className="w-full gap-2"
                  disabled={
                    starting ||
                    recording.status === "requesting_permissions"
                  }
                  onClick={() => void handleStart()}
                >
                  <Play className="h-4 w-4" />
                  {starting || recording.status === "requesting_permissions"
                    ? "Starting Studio..."
                    : "Start Recording"}
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    className="flex-1 gap-2"
                    onClick={handlePauseResume}
                  >
                    {recording.status === "paused" ? (
                      <>
                        <Play className="h-4 w-4" /> Resume
                      </>
                    ) : (
                      <>
                        <Pause className="h-4 w-4" /> Pause
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="lg"
                    className="flex-1 gap-2"
                    onClick={() => void handleStop()}
                  >
                    <Square className="h-4 w-4" /> Stop &amp; Process
                  </Button>
                </>
              )}
            </div>

            {!isSessionRunning ? (
              <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                Closing this tab during recording triggers an unsaved session
                warning.
              </p>
            ) : null}
          </CardContent>
        </Card>

        {/* Right Panel: Live Transcript */}
        <div className="lg:col-span-7">
          <LiveTranscriptPanel
            segments={transcript.segments}
            interimSegment={transcript.interimSegment}
            highlights={highlights}
            wsState={ws.state}
            reconnectAttempt={ws.reconnectAttempt}
            wsError={ws.lastError}
            recordingActive={isSessionRunning}
            highlightsSupported={highlightsSupported}
            autoScroll={transcript.autoScroll}
            onToggleAutoScroll={() =>
              transcript.setAutoScroll((prev) => !prev)
            }
            onHighlightNow={() => void handleHighlightNow()}
            onHighlightSegment={(seg) => void handleHighlightSegment(seg)}
          />
        </div>
      </div>
    </div>
  );
}
