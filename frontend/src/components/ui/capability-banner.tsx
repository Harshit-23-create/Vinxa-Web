"use client";

import React from "react";
import { PlugZap, RefreshCw } from "lucide-react";
import type { CapabilityKey } from "@/types";
import { useCapabilities } from "@/contexts/CapabilityContext";
import { Button } from "./button";

interface CapabilityBannerProps {
  capability: CapabilityKey;
  featureLabel: string;
}

export function CapabilityBanner({
  capability,
  featureLabel,
}: CapabilityBannerProps) {
  const { capabilities, backendReachable, probing, refreshCapabilities } =
    useCapabilities();
  const state = capabilities[capability];

  if (probing || state?.status !== "unavailable") return null;

  return (
    <div
      role="status"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm"
    >
      <div className="flex items-start gap-3">
        <PlugZap className="h-4 w-4 text-amber-400 mt-0.5 shrink-0" />
        <div>
          <p className="font-medium text-foreground">
            {featureLabel} — Backend Endpoint Unavailable
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {state.reason ||
              (backendReachable === false
                ? "Cannot reach the Vinxa backend server. Start the backend and retry."
                : "This endpoint is not yet enabled on the connected backend.")}
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => void refreshCapabilities()}
        className="shrink-0 gap-1.5"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Re-check Backend
      </Button>
    </div>
  );
}
