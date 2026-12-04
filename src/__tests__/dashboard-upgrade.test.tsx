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
import { taskService } from "@/services/task.service";
import { disableDemoMode, enableDemoMode } from "@/services/demo.store";

const stableRouter = { replace: vi.fn(), push: vi.fn() };
const stableSearchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => stableRouter,
  usePathname: () => "/dashboard",
  useSearchParams: () => stableSearchParams,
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

describe("Upgraded Dashboard UI & Integration", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    disableDemoMode();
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

  it("renders upgraded header, KPIs, Quick Access, Meeting Activity, Recent Meetings, Tasks, and Insights for authenticated user", async () => {
    vi.spyOn(authService, "getSession").mockResolvedValue({
      id: "u-1",
      name: "Jordan Lee",
      email: "jordan@company.com",
      onboardingCompleted: true,
    });
    vi.spyOn(meetingService, "getDashboardSummary").mockResolvedValue({
      stats: {
        totalMeetings: 5,
        totalRecordingSeconds: 4200,
        pendingTasks: 2,
        completedTasks: 7,
      },
      recentMeetings: [
        {
          id: "m-1",
          title: "Enterprise Security Audit",
          status: "completed",
          durationSeconds: 1500,
          speakerCount: 4,
          hasTranscript: true,
          hasNotes: true,
          recordedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        },
      ],
      pendingTasksList: [
        {
          id: "t-1",
          meetingId: "m-1",
          title: "Rotate production signing keys",
          owner: "Jordan Lee",
          dueDate: "2026-12-20",
          priority: "high",
          status: "pending",
          canEdit: true,
          evidence: [],
          createdAt: new Date().toISOString(),
        },
      ],
      recentSummaries: [
        {
          meetingId: "m-1",
          meetingTitle: "Enterprise Security Audit",
          recordedAt: new Date().toISOString(),
          summary: "Confirmed zero critical vulnerabilities and scheduled key rotation.",
        },
      ],
    });
    vi.spyOn(meetingService, "listMeetings").mockResolvedValue({
      items: [
        {
          id: "m-1",
          title: "Enterprise Security Audit",
          status: "completed",
          durationSeconds: 1500,
          speakerCount: 4,
          hasTranscript: true,
          hasNotes: true,
          recordedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        },
      ],
      pagination: { page: 1, limit: 100, total: 1, totalPages: 1 },
    });
    const updateTaskSpy = vi.spyOn(taskService, "updateTask").mockResolvedValue({
      id: "t-1",
      meetingId: "m-1",
      title: "Rotate production signing keys",
      owner: "Jordan Lee",
      dueDate: "2026-12-20",
      priority: "high",
      status: "completed",
      canEdit: true,
      evidence: [],
      createdAt: new Date().toISOString(),
    });

    const { default: DashboardPage } = await import(
      "@/app/(authenticated)/dashboard/page"
    );
    const user = userEvent.setup();

    render(
      <Providers>
        <DashboardPage />
      </Providers>
    );

    // Header
    expect(await screen.findByText(/Welcome back, Jordan Lee/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Here's where your recent calls, notes, and follow-ups stand\./i)
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Demo Workspace/i)
    ).not.toBeInTheDocument();

    // KPI Cards
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("1h 10m")).toBeInTheDocument();

    // Quick Access links
    expect(screen.getByText("Start a New Meeting")).toBeInTheDocument();
    expect(screen.getByText("Browse Meeting History")).toBeInTheDocument();
    expect(screen.getByText("View AI Notes")).toBeInTheDocument();
    expect(screen.getByText("Manage Tasks")).toBeInTheDocument();

    // Meeting Activity controls
    expect(screen.getByText("Meeting Activity")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "7 days" }));
    await user.click(screen.getByRole("button", { name: "Duration (min)" }));

    // Recent Meetings contextual links
    expect(screen.getByRole("link", { name: /View All Meetings/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Transcript$/i })).toBeInTheDocument();

    // Pending Action Items complete toggle
    await user.click(
      screen.getByRole("button", {
        name: /Complete task Rotate production signing keys/i,
      })
    );
    await waitFor(() => {
      expect(updateTaskSpy).toHaveBeenCalledWith("t-1", { status: "completed" });
    });

    // Insights section
    expect(screen.getByText("Your Meeting Insights")).toBeInTheDocument();
  });

  it("renders clean empty states when database has zero meetings and zero tasks", async () => {
    vi.spyOn(authService, "getSession").mockResolvedValue({
      id: "u-2",
      name: "New User",
      email: "new@company.com",
      onboardingCompleted: true,
    });
    vi.spyOn(meetingService, "getDashboardSummary").mockResolvedValue({
      stats: {
        totalMeetings: 0,
        totalRecordingSeconds: 0,
        pendingTasks: 0,
        completedTasks: 0,
      },
      recentMeetings: [],
      pendingTasksList: [],
      recentSummaries: [],
    });
    vi.spyOn(meetingService, "listMeetings").mockResolvedValue({
      items: [],
      pagination: { page: 1, limit: 100, total: 0, totalPages: 1 },
    });

    const { default: DashboardPage } = await import(
      "@/app/(authenticated)/dashboard/page"
    );

    render(
      <Providers>
        <DashboardPage />
      </Providers>
    );

    expect(
      await screen.findByText(/No recorded meetings in the last 30 days/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/No meetings match this view/i)).toBeInTheDocument();
    expect(screen.getByText(/No pending action items/i)).toBeInTheDocument();
    expect(screen.getByText(/No AI summaries available yet/i)).toBeInTheDocument();
  });

  it("distinguishes Demo Mode visually when running a Demo session", async () => {
    enableDemoMode();
    const { default: DashboardPage } = await import(
      "@/app/(authenticated)/dashboard/page"
    );

    render(
      <Providers>
        <DashboardPage />
      </Providers>
    );

    expect(
      await screen.findByText(/Demo Workspace · Sample Data/i)
    ).toBeInTheDocument();
  });
});
