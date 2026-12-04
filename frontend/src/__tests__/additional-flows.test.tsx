import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { ToastProvider } from "@/contexts/ToastContext";
import { CapabilityProvider } from "@/contexts/CapabilityContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { authService } from "@/services/auth.service";
import { capabilityService } from "@/services/capability.service";
import { meetingService } from "@/services/meeting.service";
import { sharingService } from "@/services/sharing.service";
import { settingsService } from "@/services/settings.service";
import { ApiError } from "@/services/api";

const stableRouter = { replace: vi.fn(), push: vi.fn() };
const stableSearchParams = new URLSearchParams();
const stableParams = { meetingId: "m-1", shareToken: "valid_share_token_99" };

vi.mock("next/navigation", () => ({
  useRouter: () => stableRouter,
  usePathname: () => "/dashboard",
  useSearchParams: () => stableSearchParams,
  useParams: () => stableParams,
}));

function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <ToastProvider>
        <CapabilityProvider>
          <AuthProvider>{children}</AuthProvider>
        </CapabilityProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe("Additional End-to-End Frontend Flows", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authService, "getSession").mockResolvedValue({
      id: "u-1",
      name: "Jordan Lee",
      email: "jordan@vinxa.ai",
      onboardingCompleted: true,
    });
    vi.spyOn(capabilityService, "probeBackendCapabilities").mockResolvedValue({
      backendReachable: true,
      capabilities: {
        auth: { status: "available" },
        passwordReset: { status: "available" },
        dashboard: { status: "available" },
        meetings: { status: "available" },
        recording: { status: "available" },
        transcription: { status: "available" },
        highlights: { status: "available" },
        aiNotes: { status: "available" },
        editNotes: { status: "available" },
        tasks: { status: "available" },
        assistant: { status: "available" },
        assistantStreaming: { status: "available" },
        sharing: { status: "available" },
        integrations: { status: "available" },
        deleteAccount: { status: "available" },
      },
    });
  });

  it("renders Dashboard real stats, recent meetings, and pending tasks", async () => {
    vi.spyOn(meetingService, "getDashboardSummary").mockResolvedValue({
      stats: {
        totalMeetings: 12,
        totalRecordingSeconds: 5400,
        pendingTasks: 4,
        completedTasks: 9,
      },
      recentMeetings: [
        {
          id: "m-1",
          title: "Weekly Product Sync",
          status: "completed",
          durationSeconds: 1800,
          speakerCount: 3,
          hasTranscript: true,
          hasNotes: true,
          recordedAt: "2026-12-03T10:00:00Z",
          createdAt: "2026-12-03T10:00:00Z",
        },
      ],
      pendingTasksList: [
        {
          id: "t-10",
          meetingId: "m-1",
          title: "Finalize SLA document",
          owner: "Jordan",
          dueDate: "2026-12-12",
          priority: "high",
          status: "pending",
          evidence: [],
          createdAt: "2026-12-03T10:00:00Z",
        },
      ],
      recentSummaries: [
        {
          meetingId: "m-1",
          meetingTitle: "Weekly Product Sync",
          recordedAt: "2026-12-03T10:00:00Z",
          summary: "Confirmed launch timeline and SLA review.",
        },
      ],
    });

    const { default: DashboardPage } = await import(
      "@/app/(authenticated)/dashboard/page"
    );

    render(
      <Providers>
        <DashboardPage />
      </Providers>
    );

    expect(await screen.findByText(/Welcome back, Jordan/i)).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("1h 30m")).toBeInTheDocument();
    expect(screen.getAllByText("Weekly Product Sync").length).toBeGreaterThan(0);
    expect(screen.getByText("Finalize SLA document")).toBeInTheDocument();
  });

  it("handles valid public shared meeting notes and evidence without auth", async () => {
    vi.spyOn(sharingService, "getPublicSharedMeeting").mockResolvedValue({
      title: "Public Board Update",
      recordedAt: "2026-12-02T14:00:00Z",
      durationSeconds: 1200,
      speakerCount: 3,
      allowEvidence: true,
      allowTranscript: true,
      notes: {
        summary: "Reviewed Q4 growth targets.",
        keyPoints: ["Enterprise pipeline expanded"],
        decisions: [
          {
            id: "d-1",
            title: "Approve EMEA expansion budget",
            rationale: "Strong inbound demand",
            evidence: [
              {
                segmentId: "seg-9",
                speaker: "CFO",
                startTime: 90,
                quote: "We approve the EMEA expansion budget.",
              },
            ],
          },
        ],
        actionItems: [],
        highlights: [],
        unresolvedQuestions: [],
      },
      segments: [
        {
          id: "seg-9",
          speaker: "CFO",
          startTime: 90,
          text: "We approve the EMEA expansion budget.",
          isFinal: true,
        },
      ],
    });

    const { default: PublicSharedMeetingPage } = await import(
      "@/app/shared/meeting/[shareToken]/page"
    );

    render(<PublicSharedMeetingPage />);

    expect(await screen.findByText("Public Board Update")).toBeInTheDocument();
    expect(screen.getByText("Reviewed Q4 growth targets.")).toBeInTheDocument();
    expect(screen.getByText("Approve EMEA expansion budget")).toBeInTheDocument();
    expect(
      screen.getByText("We approve the EMEA expansion budget.")
    ).toBeInTheDocument();
  });

  it("shows honest Disconnected integration statuses in Settings unless backend confirms connected", async () => {
    vi.spyOn(settingsService, "getSettings").mockResolvedValue({
      profile: { name: "Jordan Lee", email: "jordan@vinxa.ai" },
      audio: {
        preferredMicDeviceId: "",
        noiseSuppression: true,
        echoCancellation: true,
        autoGainControl: true,
      },
      language: { preferredTranscriptionLanguage: "en-US" },
      privacy: {
        retentionDays: 90,
        requireConsentPrompt: true,
        allowModelTraining: false,
      },
      notifications: {
        emailOnSummaryReady: true,
        emailOnTaskAssigned: true,
        inAppToasts: true,
      },
      accessibility: {
        reducedMotion: false,
        highContrastFocus: true,
      },
    });
    vi.spyOn(settingsService, "getIntegrations").mockResolvedValue({
      jira: { connected: false },
      azureDevOps: { connected: false },
    });

    const { default: SettingsPage } = await import(
      "@/app/(authenticated)/settings/page"
    );
    const user = userEvent.setup();

    render(
      <Providers>
        <SettingsPage />
      </Providers>
    );

    await user.click(await screen.findByRole("tab", { name: /integrations/i }));
    const badges = await screen.findAllByText("Not Connected");
    expect(badges).toHaveLength(2);
  });

  it("marks password reset unavailable when backend returns 501", async () => {
    vi.spyOn(authService, "forgotPassword").mockRejectedValue(
      new ApiError({
        status: 501,
        code: "ENDPOINT_UNAVAILABLE",
        message: "Password reset is not implemented.",
      })
    );

    const { default: ForgotPasswordPage } = await import(
      "@/app/forgot-password/page"
    );
    const user = userEvent.setup();

    render(
      <Providers>
        <ForgotPasswordPage />
      </Providers>
    );

    await user.type(
      screen.getByLabelText(/account email/i),
      "jordan@vinxa.ai"
    );
    await user.click(screen.getByRole("button", { name: /send reset link/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Password Reset — Backend Endpoint Unavailable/i)
      ).toBeInTheDocument();
    });
  });
});
