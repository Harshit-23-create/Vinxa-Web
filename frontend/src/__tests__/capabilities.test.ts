import { describe, it, expect, vi, beforeEach } from "vitest";
import { AxiosError } from "axios";
import { apiClient, ApiError, normalizeApiError } from "@/services/api";
import { capabilityService } from "@/services/capability.service";
import { sanitizeShareToken } from "@/utils/format";
import { buildMeetingMarkdown } from "@/utils/export";

describe("Capability Layer, Share Security & Export Utils", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("probes backend capabilities and marks disabled flags unavailable", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValueOnce({
      data: {
        capabilities: {
          auth: true,
          meetings: true,
          sharing: false,
          integrations: false,
        },
      },
    });

    const result = await capabilityService.probeBackendCapabilities();
    expect(result.backendReachable).toBe(true);
    expect(result.capabilities.auth.status).toBe("available");
    expect(result.capabilities.sharing.status).toBe("unavailable");
    expect(result.capabilities.integrations.status).toBe("unavailable");
  });

  it("marks backend unreachable when network error occurs", async () => {
    vi.spyOn(apiClient, "get").mockRejectedValue(
      new ApiError({
        status: 0,
        code: "NETWORK_ERROR",
        message: "Connection refused",
      })
    );

    const result = await capabilityService.probeBackendCapabilities();
    expect(result.backendReachable).toBe(false);
    expect(result.capabilities.meetings.status).toBe("unavailable");
  });

  it("sanitizes share tokens against injection characters", () => {
    expect(sanitizeShareToken("abc_123-XYZ/../../etc")).toBe("abc_123-XYZetc");
  });

  it("extracts nested backend error.message cleanly instead of [object Object]", () => {
    const err = new AxiosError(
      "Unauthorized",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 401,
        statusText: "Unauthorized",
        headers: {},
        config: {} as never,
        data: {
          error: {
            code: "INVALID_CREDENTIALS",
            message: "Invalid email or password",
          },
        },
      }
    );
    const normalized = normalizeApiError(err);
    expect(normalized.message).toBe("Invalid email or password");
    expect(normalized.code).toBe("UNAUTHORIZED");
  });

  it("builds valid Markdown export with summary, decisions, action items, and transcript", () => {
    const md = buildMeetingMarkdown(
      {
        title: "Q4 Architecture Review",
        recordedAt: "2026-12-01T10:00:00Z",
        durationSeconds: 125,
        speakerCount: 2,
        notes: {
          summary: "Aligned on WebSocket protocol.",
          keyPoints: ["Low-latency streaming enabled"],
          decisions: [
            {
              id: "d1",
              title: "Use Opus audio chunks",
              rationale: "Better bandwidth efficiency",
              evidence: [],
            },
          ],
          actionItems: [
            {
              id: "t1",
              meetingId: "m1",
              title: "Deploy WS gateway",
              owner: "Sam",
              dueDate: "2026-12-10",
              priority: "high",
              status: "pending",
              evidence: [],
              createdAt: "2026-12-01T10:00:00Z",
            },
          ],
          highlights: [],
          unresolvedQuestions: [],
          editable: false,
          status: "ready",
        },
      },
      [{ speaker: "Sam", startTime: 12, text: "Let's ship Opus streaming." }]
    );

    expect(md).toContain("# Q4 Architecture Review");
    expect(md).toContain("Aligned on WebSocket protocol.");
    expect(md).toContain("**Use Opus audio chunks**");
    expect(md).toContain("- [ ] Deploy WS gateway (Owner: Sam)");
    expect(md).toContain("**[00:12] Sam:** Let's ship Opus streaming.");
  });
});
