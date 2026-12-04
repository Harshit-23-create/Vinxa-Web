import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { ToastProvider } from "@/contexts/ToastContext";
import { CapabilityProvider } from "@/contexts/CapabilityContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { authService } from "@/services/auth.service";
import { capabilityService } from "@/services/capability.service";
import { meetingService } from "@/services/meeting.service";
import { transcriptService } from "@/services/transcript.service";
import { taskService } from "@/services/task.service";
import { assistantService } from "@/services/assistant.service";
import { sharingService } from "@/services/sharing.service";
import { ApiError } from "@/services/api";

let mockParams: Record<string, string> = { meetingId: "m-1", shareToken: "valid_token_12345" };
const stableSearchParams = new URLSearchParams();
const stableRouter = { replace: vi.fn(), push: vi.fn() };

vi.mock("next/navigation", () => ({
  useRouter: () => stableRouter,
  usePathname: () => "/meetings",
  useSearchParams: () => stableSearchParams,
  useParams: () => mockParams,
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

describe("Core Product Modules Integration", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockParams = { meetingId: "m-1", shareToken: "valid_token_12345" };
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

  it("switches between dark and light themes cleanly", async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    );

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    await user.click(screen.getByRole("button", { name: /switch to light theme/i }));
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("renders Meeting History list and triggers delete confirmation", async () => {
    const deleteSpy = vi.spyOn(meetingService, "deleteMeeting").mockResolvedValue();
    vi.spyOn(meetingService, "listMeetings").mockResolvedValue({
      items: [
        {
          id: "m-1",
          title: "Architecture Alignment",
          status: "completed",
          durationSeconds: 1800,
          speakerCount: 4,
          hasTranscript: true,
          hasNotes: true,
          recordedAt: "2026-12-01T09:00:00Z",
          createdAt: "2026-12-01T09:00:00Z",
        },
      ],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    const { default: MeetingsHistoryPage } = await import(
      "@/app/(authenticated)/meetings/page"
    );
    const user = userEvent.setup();

    render(
      <Providers>
        <MeetingsHistoryPage />
      </Providers>
    );

    expect(await screen.findByText("Architecture Alignment")).toBeInTheDocument();
    expect(screen.getByText("30:00")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /actions for architecture alignment/i })
    );
    await user.click(await screen.findByText("Delete"));
    await user.click(
      await screen.findByRole("button", { name: /delete meeting/i })
    );

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith("m-1");
    });
  });

  it("renders AI Notes tabs and jumps to transcript segment when clicking evidence", async () => {
    vi.spyOn(meetingService, "getMeeting").mockResolvedValue({
      id: "m-1",
      title: "Pricing Strategy Sync",
      status: "completed",
      durationSeconds: 900,
      speakerCount: 2,
      hasTranscript: true,
      hasNotes: true,
      recordedAt: "2026-12-02T10:00:00Z",
      createdAt: "2026-12-02T10:00:00Z",
      speakers: ["Alice", "Bob"],
      notes: {
        summary: "Agreed on annual tier discount.",
        keyPoints: ["20% discount for annual billing"],
        decisions: [
          {
            id: "d-1",
            title: "Launch annual Pro plan at $24/seat",
            rationale: "Improves retention",
            confirmedBy: "Alice",
            evidence: [
              {
                segmentId: "seg-42",
                speaker: "Alice",
                startTime: 135,
                quote: "Let's launch the annual Pro plan at twenty-four dollars.",
              },
            ],
          },
        ],
        actionItems: [],
        highlights: [],
        unresolvedQuestions: [],
        editable: false,
        status: "ready",
      },
    });
    vi.spyOn(transcriptService, "getTranscript").mockResolvedValue({
      speakers: ["Alice"],
      segments: [
        {
          id: "seg-42",
          speaker: "Alice",
          startTime: 135,
          text: "Let's launch the annual Pro plan at twenty-four dollars.",
          isFinal: true,
        },
      ],
    });

    const { default: MeetingDetailPage } = await import(
      "@/app/(authenticated)/meetings/[meetingId]/page"
    );
    const user = userEvent.setup();

    render(
      <Providers>
        <MeetingDetailPage />
      </Providers>
    );

    expect(await screen.findByText("Pricing Strategy Sync")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /decisions/i }));
    const evBtn = await screen.findByRole("button", { name: /02:15/i });
    await user.click(evBtn);

    expect(
      await screen.findByText(/Let's launch the annual Pro plan at twenty-four dollars\./i)
    ).toBeInTheDocument();
  });

  it("renders Task Management and toggles task completion", async () => {
    vi.spyOn(taskService, "listTasks").mockResolvedValue({
      tasks: [
        {
          id: "t-1",
          meetingId: "m-1",
          meetingTitle: "Pricing Strategy Sync",
          title: "Publish updated pricing page",
          owner: "Bob",
          dueDate: "2026-12-10",
          priority: "high",
          status: "pending",
          evidence: [],
          createdAt: "2026-12-02T10:00:00Z",
          canEdit: true,
        },
      ],
      capabilities: {
        canEdit: true,
        canAssign: true,
        canSyncJira: true,
        canSyncAzureDevOps: false,
      },
    });
    const updateSpy = vi.spyOn(taskService, "updateTask").mockResolvedValue({
      id: "t-1",
      meetingId: "m-1",
      meetingTitle: "Pricing Strategy Sync",
      title: "Publish updated pricing page",
      owner: "Bob",
      dueDate: "2026-12-10",
      priority: "high",
      status: "completed",
      evidence: [],
      createdAt: "2026-12-02T10:00:00Z",
      canEdit: true,
    });

    const { default: TasksPage } = await import("@/app/(authenticated)/tasks/page");
    const user = userEvent.setup();

    render(
      <Providers>
        <TasksPage />
      </Providers>
    );

    expect(await screen.findByText("Publish updated pricing page")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /sync jira/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /sync ado/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /complete/i }));
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith("t-1", { status: "completed" });
    });
  });

  it("handles Meeting AI Assistant citations and insufficient-evidence state", async () => {
    vi.spyOn(meetingService, "listMeetings").mockResolvedValue({
      items: [
        {
          id: "m-1",
          title: "Backend Architecture",
          status: "completed",
          durationSeconds: 600,
          speakerCount: 2,
          hasTranscript: true,
          hasNotes: true,
          recordedAt: "2026-12-02T10:00:00Z",
          createdAt: "2026-12-02T10:00:00Z",
        },
      ],
      pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
    });
    vi.spyOn(assistantService, "listConversations").mockResolvedValue([]);
    vi.spyOn(assistantService, "streamQuery").mockResolvedValue(false);
    vi.spyOn(assistantService, "query").mockResolvedValue({
      conversationId: "c-1",
      answer: "No decision about mobile pricing was found in the transcript.",
      citations: [],
      insufficientEvidence: true,
    });

    const { default: AssistantPage } = await import(
      "@/app/(authenticated)/assistant/page"
    );
    const user = userEvent.setup();

    render(
      <Providers>
        <AssistantPage />
      </Providers>
    );

    const input = await screen.findByLabelText(/ask meeting assistant/i);
    await waitFor(() => expect(input).not.toBeDisabled());
    await user.type(input, "What about mobile pricing?");
    await user.click(screen.getByRole("button", { name: /send question/i }));

    expect(
      await screen.findByText(/insufficient transcript evidence/i)
    ).toBeInTheDocument();
  });

  it("renders safe unavailable state for expired or invalid public share links", async () => {
    vi.spyOn(sharingService, "getPublicSharedMeeting").mockRejectedValue(
      new ApiError({
        status: 404,
        code: "NOT_FOUND",
        message: "Expired share token",
      })
    );

    const { default: PublicSharedMeetingPage } = await import(
      "@/app/shared/meeting/[shareToken]/page"
    );

    render(<PublicSharedMeetingPage />);
    expect(
      await screen.findByText(/Shared Notes Unavailable/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/expired, been revoked, or does not exist/i)
    ).toBeInTheDocument();
  });
});
