import type { CapabilityKey, CapabilityMap, CapabilityState } from "@/types";
import { apiClient, ApiError } from "./api";

const ALL_KEYS: CapabilityKey[] = [
  "auth",
  "passwordReset",
  "dashboard",
  "meetings",
  "recording",
  "transcription",
  "highlights",
  "aiNotes",
  "editNotes",
  "tasks",
  "assistant",
  "assistantStreaming",
  "sharing",
  "integrations",
  "deleteAccount",
];

export function createInitialCapabilities(): CapabilityMap {
  const map = {} as CapabilityMap;
  for (const key of ALL_KEYS) {
    map[key] = { status: "checking" };
  }
  return map;
}

export interface ProbeResult {
  backendReachable: boolean;
  capabilities: CapabilityMap;
  errorMessage?: string;
}

export const capabilityService = {
  async probeBackendCapabilities(): Promise<ProbeResult> {
    const capabilities = createInitialCapabilities();

    try {
      const res = await apiClient.get<{
        capabilities?: Partial<Record<CapabilityKey, boolean>>;
      }>("/capabilities", { timeout: 5000 });

      const serverCaps = res.data?.capabilities ?? {};
      for (const key of ALL_KEYS) {
        const enabled = serverCaps[key];
        capabilities[key] =
          enabled === false
            ? {
                status: "unavailable",
                reason: "Disabled or unsupported by backend configuration.",
              }
            : { status: "available" };
      }

      return { backendReachable: true, capabilities };
    } catch (err) {
      const apiErr = err as ApiError;

      // Backend might exist without /capabilities — probe /health
      if (apiErr.status === 404 || apiErr.status === 501) {
        try {
          await apiClient.get("/health", { timeout: 5000 });
          const unsupportedByDefault = new Set<CapabilityKey>([
            "assistant",
            "assistantStreaming",
            "sharing",
            "integrations",
            "deleteAccount",
          ]);
          for (const key of ALL_KEYS) {
            capabilities[key] = unsupportedByDefault.has(key)
              ? {
                  status: "unavailable",
                  reason: "Not yet enabled on the connected Vinxa backend.",
                }
              : { status: "available" };
          }
          return { backendReachable: true, capabilities };
        } catch (healthErr) {
          const hErr = healthErr as ApiError;
          if (!hErr.isNetworkError) {
            for (const key of ALL_KEYS) {
              capabilities[key] = { status: "available" };
            }
            return { backendReachable: true, capabilities };
          }
        }
      }

      if (apiErr.isNetworkError) {
        for (const key of ALL_KEYS) {
          capabilities[key] = {
            status: "unavailable",
            reason: apiErr.message,
          };
        }
        return {
          backendReachable: false,
          capabilities,
          errorMessage: apiErr.message,
        };
      }

      // Any non-network HTTP response (e.g., 401 on /capabilities) means backend is reachable
      for (const key of ALL_KEYS) {
        capabilities[key] = { status: "available" };
      }
      return { backendReachable: true, capabilities };
    }
  },

  deriveStateFromError(err: ApiError, endpoint?: string): CapabilityState | null {
    if (err.isNetworkError || err.status === 501 || err.status === 405) {
      return {
        status: "unavailable",
        reason: err.message,
        endpoint,
      };
    }
    if (err.status === 404 && endpoint) {
      return {
        status: "unavailable",
        reason: `Endpoint ${endpoint} is not available on the connected backend.`,
        endpoint,
      };
    }
    return null;
  },
};
