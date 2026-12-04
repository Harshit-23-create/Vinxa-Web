"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { CapabilityKey, CapabilityMap } from "@/types";
import { ApiError } from "@/services/api";
import {
  capabilityService,
  createInitialCapabilities,
} from "@/services/capability.service";
import { isDemoMode } from "@/services/demo.store";

interface CapabilityContextValue {
  capabilities: CapabilityMap;
  backendReachable: boolean | null;
  probing: boolean;
  lastError: string | null;
  refreshCapabilities: () => Promise<void>;
  reportEndpointError: (key: CapabilityKey, error: unknown, endpoint?: string) => void;
  isAvailable: (key: CapabilityKey) => boolean;
}

const CapabilityContext = createContext<CapabilityContextValue | undefined>(
  undefined
);

export function CapabilityProvider({ children }: { children: React.ReactNode }) {
  const [capabilities, setCapabilities] = useState<CapabilityMap>(
    createInitialCapabilities
  );
  const [backendReachable, setBackendReachable] = useState<boolean | null>(null);
  const [probing, setProbing] = useState<boolean>(true);
  const [lastError, setLastError] = useState<string | null>(null);

  const refreshCapabilities = useCallback(async () => {
    setProbing(true);
    if (isDemoMode()) {
      const caps = createInitialCapabilities();
      (Object.keys(caps) as CapabilityKey[]).forEach((k) => {
        caps[k] = { status: "available" };
      });
      setCapabilities(caps);
      setBackendReachable(true);
      setLastError(null);
      setProbing(false);
      return;
    }
    const result = await capabilityService.probeBackendCapabilities();
    setCapabilities(result.capabilities);
    setBackendReachable(result.backendReachable);
    setLastError(result.errorMessage ?? null);
    setProbing(false);
  }, []);

  useEffect(() => {
    void refreshCapabilities();
  }, [refreshCapabilities]);

  const reportEndpointError = useCallback(
    (key: CapabilityKey, error: unknown, endpoint?: string) => {
      if (error instanceof ApiError) {
        const derived = capabilityService.deriveStateFromError(error, endpoint);
        if (derived) {
          setCapabilities((prev) => ({
            ...prev,
            [key]: derived,
          }));
          if (error.isNetworkError) {
            setBackendReachable(false);
            setLastError(error.message);
          }
        }
      }
    },
    []
  );

  const isAvailable = useCallback(
    (key: CapabilityKey) => capabilities[key]?.status === "available",
    [capabilities]
  );

  return (
    <CapabilityContext.Provider
      value={{
        capabilities,
        backendReachable,
        probing,
        lastError,
        refreshCapabilities,
        reportEndpointError,
        isAvailable,
      }}
    >
      {children}
    </CapabilityContext.Provider>
  );
}

export function useCapabilities(): CapabilityContextValue {
  const ctx = useContext(CapabilityContext);
  if (!ctx) {
    throw new Error("useCapabilities must be used inside CapabilityProvider");
  }
  return ctx;
}
