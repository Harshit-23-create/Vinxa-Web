"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Share2,
  Copy,
  ExternalLink,
  Trash2,
  Check,
  AlertCircle,
} from "lucide-react";
import type { ShareConfig } from "@/types";
import { sharingService } from "@/services/sharing.service";
import { ApiError } from "@/services/api";
import { useCapabilities } from "@/contexts/CapabilityContext";
import { useToast } from "@/contexts/ToastContext";
import { formatDateTime } from "@/utils/format";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";

interface ShareModalProps {
  meetingId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ShareModal({ meetingId, open, onOpenChange }: ShareModalProps) {
  const { toast } = useToast();
  const { reportEndpointError } = useCapabilities();

  const [share, setShare] = useState<ShareConfig | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [expiryHours, setExpiryHours] = useState<string>("168"); // 7 days default
  const [allowEvidence, setAllowEvidence] = useState(true);
  const [allowTranscript, setAllowTranscript] = useState(false);

  const loadShare = useCallback(async () => {
    if (!open || !meetingId) return;
    setLoading(true);
    setError(null);
    try {
      const cfg = await sharingService.getShareConfig(meetingId);
      setShare(cfg);
      if (cfg) {
        setAllowEvidence(cfg.allowEvidence);
        setAllowTranscript(cfg.allowTranscript);
      }
    } catch (err) {
      const apiErr = err as ApiError;
      reportEndpointError("sharing", apiErr, "/meetings/:id/share");
      setError(apiErr.message || "Sharing is unavailable.");
    } finally {
      setLoading(false);
    }
  }, [meetingId, open, reportEndpointError]);

  useEffect(() => {
    void loadShare();
  }, [loadShare]);

  const computeExpiresAt = (): string | null => {
    if (expiryHours === "never") return null;
    const hours = Number(expiryHours);
    if (!Number.isFinite(hours) || hours <= 0) return null;
    return new Date(Date.now() + hours * 3600 * 1000).toISOString();
  };

  const handleGenerate = async () => {
    setSaving(true);
    setError(null);
    try {
      const created = await sharingService.createOrUpdateShare(meetingId, {
        expiresAt: computeExpiresAt(),
        allowEvidence,
        allowTranscript,
      });
      setShare(created);
      toast({
        variant: "success",
        title: "Read-only share link ready",
      });
    } catch (err) {
      const apiErr = err as ApiError;
      reportEndpointError("sharing", apiErr, "/meetings/:id/share");
      setError(apiErr.message || "Could not create share link.");
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async () => {
    setSaving(true);
    setError(null);
    try {
      await sharingService.revokeShare(meetingId);
      setShare(null);
      toast({
        variant: "info",
        title: "Share link revoked",
        description: "Public access to this meeting has been disabled.",
      });
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || "Could not revoke share link.");
    } finally {
      setSaving(false);
    }
  };

  const publicHref = share
    ? typeof window !== "undefined"
      ? `${window.location.origin}/shared/meeting/${encodeURIComponent(share.token)}`
      : `/shared/meeting/${encodeURIComponent(share.token)}`
    : "";

  const handleCopy = async () => {
    if (!publicHref) return;
    try {
      await navigator.clipboard.writeText(publicHref);
      setCopied(true);
      toast({ variant: "success", title: "Share link copied" });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ variant: "error", title: "Clipboard copy failed" });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 className="h-5 w-5 text-primary" />
            Share Read-Only Meeting Notes
          </DialogTitle>
          <DialogDescription>
            Generate an unauthenticated read-only link. Private account
            metadata is never exposed.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Checking share status...
          </p>
        ) : (
          <div className="space-y-4">
            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            ) : null}

            <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
              <div className="space-y-1.5">
                <Label htmlFor="share-expiry">Link expiration</Label>
                <Select
                  id="share-expiry"
                  value={expiryHours}
                  onChange={(e) => setExpiryHours(e.target.value)}
                  options={[
                    { value: "24", label: "Expires in 24 hours" },
                    { value: "168", label: "Expires in 7 days" },
                    { value: "720", label: "Expires in 30 days" },
                    { value: "never", label: "No expiration" },
                  ]}
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <div>
                  <p className="text-sm font-medium">Include Evidence Quotes</p>
                  <p className="text-xs text-muted-foreground">
                    Allow viewers to inspect linked transcript quotes
                  </p>
                </div>
                <Switch
                  aria-label="Include evidence quotes in shared view"
                  checked={allowEvidence}
                  onCheckedChange={setAllowEvidence}
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Include Full Transcript</p>
                  <p className="text-xs text-muted-foreground">
                    Expose full timestamped transcript publicly
                  </p>
                </div>
                <Switch
                  aria-label="Include full transcript in shared view"
                  checked={allowTranscript}
                  onCheckedChange={setAllowTranscript}
                />
              </div>
            </div>

            {share ? (
              <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-emerald-400">
                    Active Public Link
                  </span>
                  <span className="text-muted-foreground">
                    {share.expiresAt
                      ? `Expires ${formatDateTime(share.expiresAt)}`
                      : "Never expires"}
                  </span>
                </div>
                <div className="flex gap-2">
                  <Input readOnly value={publicHref} aria-label="Share URL" />
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    onClick={() => void handleCopy()}
                    aria-label="Copy share link"
                  >
                    {copied ? (
                      <Check className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button asChild variant="outline" size="sm" className="gap-1.5">
                    <a
                      href={`/shared/meeting/${encodeURIComponent(share.token)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Preview Public Page
                    </a>
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={saving}
                    onClick={() => void handleGenerate()}
                  >
                    Update Settings
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={saving}
                    onClick={() => void handleRevoke()}
                    className="gap-1.5 ml-auto"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Revoke Link
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                type="button"
                className="w-full"
                disabled={saving}
                onClick={() => void handleGenerate()}
              >
                {saving ? "Generating..." : "Generate Read-Only Share Link"}
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
