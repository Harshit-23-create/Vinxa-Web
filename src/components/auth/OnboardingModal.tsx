"use client";

import React, { useState } from "react";
import {
  Mic,
  MonitorSpeaker,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/contexts/ToastContext";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function OnboardingModal() {
  const { user, completeOnboarding } = useAuth();
  const { toast } = useToast();
  const [micStatus, setMicStatus] = useState<
    "idle" | "checking" | "granted" | "denied"
  >("idle");
  const [micError, setMicError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const open = Boolean(user && !user.onboardingCompleted);

  const handleTestMicrophone = async () => {
    setMicStatus("checking");
    setMicError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setMicStatus("denied");
      setMicError(
        "Microphone access requires a browser with MediaDevices support over HTTPS or localhost."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setMicStatus("granted");
      toast({
        variant: "success",
        title: "Microphone ready",
        description: "Your browser microphone permission is active.",
      });
    } catch {
      setMicStatus("denied");
      setMicError(
        "Permission was declined or no microphone was found. You can update site permissions in your browser bar."
      );
    }
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      await completeOnboarding(micStatus === "granted");
      toast({
        variant: "success",
        title: "Workspace ready",
        description: "You can start recording a live meeting anytime.",
      });
    } catch {
      toast({
        variant: "error",
        title: "Could not save onboarding status",
        description: "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Welcome to Vinxa Web, {user?.name}</DialogTitle>
          <DialogDescription>
            Complete this quick setup so your microphone and browser tab audio
            capture work smoothly in your first meeting.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary shrink-0">
                  <Mic className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold">
                    1. Microphone Permission
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Grant browser microphone access to capture your voice in Live
                    Meeting Studio.
                  </p>
                </div>
              </div>
              {micStatus === "granted" ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" /> Ready
                </span>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleTestMicrophone()}
                  disabled={micStatus === "checking"}
                >
                  {micStatus === "checking" ? "Checking..." : "Allow Mic"}
                </Button>
              )}
            </div>
            {micError ? (
              <p className="flex items-center gap-1.5 text-xs text-rose-400">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {micError}
              </p>
            ) : null}
          </div>

          <div className="rounded-xl border border-border bg-muted/40 p-4 flex items-start gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary/15 text-secondary shrink-0">
              <MonitorSpeaker className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold">
                2. Shared Browser Tab Audio (Zoom, Meet, Teams)
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                When sharing a browser tab in the studio, toggle{" "}
                <strong>&ldquo;Share tab audio&rdquo;</strong> in your browser
                picker to transcribe remote speakers cleanly.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/40 p-4 flex items-start gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 shrink-0">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold">
                3. Recording Consent &amp; Transparency
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Always notify meeting participants before recording. Vinxa
                requires consent confirmation before starting every studio
                session.
              </p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            onClick={() => void handleFinish()}
            disabled={saving}
          >
            {saving ? "Saving..." : "Continue to Dashboard"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
