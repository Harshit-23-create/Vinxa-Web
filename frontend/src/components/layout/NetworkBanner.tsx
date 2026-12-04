"use client";

import React, { useEffect, useState } from "react";
import { WifiOff, RefreshCw, ServerOff } from "lucide-react";
import { useCapabilities } from "@/contexts/CapabilityContext";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";

export function NetworkBanner() {
  const [online, setOnline] = useState<boolean>(true);
  const { backendReachable, probing, refreshCapabilities } = useCapabilities();
  const { isDemoSession } = useAuth();

  useEffect(() => {
    setOnline(navigator.onLine);
    const goOnline = () => {
      setOnline(true);
      void refreshCapabilities();
    };
    const goOffline = () => setOnline(false);

    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, [refreshCapabilities]);

  if (!online) {
    return (
      <div
        role="alert"
        className="no-print flex items-center justify-between gap-3 border-b border-rose-500/30 bg-rose-500/15 px-4 py-2 text-xs font-medium text-rose-300"
      >
        <div className="flex items-center gap-2">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>
            You are currently offline. Live transcription and backend sync will
            resume when your network connection returns.
          </span>
        </div>
      </div>
    );
  }

  if (!probing && backendReachable === false && !isDemoSession) {
    return (
      <div
        role="status"
        className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-300"
      >
        <div className="flex items-center gap-2">
          <ServerOff className="h-4 w-4 shrink-0" />
          <span>
            Backend server unreachable. Features requiring API access are in
            unavailable mode until the backend connects.
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void refreshCapabilities()}
          className="h-7 gap-1.5 border-amber-500/40 text-xs"
        >
          <RefreshCw className="h-3 w-3" />
          Retry Connection
        </Button>
      </div>
    );
  }

  return null;
}
