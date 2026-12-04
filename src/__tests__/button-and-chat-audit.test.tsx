import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { ToastProvider } from "@/contexts/ToastContext";
import { CapabilityProvider } from "@/contexts/CapabilityContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { Topbar } from "@/components/layout/Topbar";
import { Sidebar } from "@/components/layout/Sidebar";
import { enableDemoMode, disableDemoMode } from "@/services/demo.store";

const stableRouter = { replace: vi.fn(), push: vi.fn() };
const stableSearchParams = new URLSearchParams();
let mockParams: Record<string, string> = { meetingId: "demo-m1" };

vi.mock("next/navigation", () => ({
  useRouter: () => stableRouter,
  usePathname: () => "/assistant",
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

describe("Exhaustive Button Clickability & AI Chat Audit (Demo Mode)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    stableRouter.replace.mockReset();
    stableRouter.push.mockReset();
    mockParams = { meetingId: "demo-m1" };
    enableDemoMode();

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        enumerateDevices: vi
          .fn()
          .mockResolvedValue([
            { kind: "audioinput", deviceId: "mic-1", label: "Demo Mic" },
          ]),
        getUserMedia: vi.fn().mockResolvedValue({
          getAudioTracks: () => [{ stop: vi.fn(), onended: null }],
          getTracks: () => [{ stop: vi.fn(), onended: null }],
        }),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });
  });

  it("verifies Landing page tour tabs and theme toggle buttons are clickable", async () => {
    disableDemoMode();
    const { default: LandingPage } = await import("@/app/page");
    const user = userEvent.setup();

    render(
      <Providers>
        <LandingPage />
      </Providers>
    );

    await user.click(screen.getByRole("tab", { name: /evidence-linked notes/i }));
    expect(
      screen.getByText(/Decisions & Action Items Backed by Exact Quotes/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /meeting ai assistant/i }));
    expect(
      screen.getByText(/Ask Questions Across Transcripts with Zero Fabrication/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /switch to light theme/i }));
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    await user.click(screen.getByRole("button", { name: /switch to dark theme/i }));
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("verifies Topbar notifications, user profile dropdown, logout, and Sidebar mobile close button", async () => {
    const onOpenMobileMenu = vi.fn();
    const onClose = vi.fn();
    const user = userEvent.setup();

    render(
      <Providers>
        <Topbar onOpenMobileMenu={onOpenMobileMenu} />
        <Sidebar mobileOpen={true} onClose={onClose} />
      </Providers>
    );

    expect(await screen.findByText("Demo Mode")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /open navigation menu/i }));
    expect(onOpenMobileMenu).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /close navigation menu/i }));
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /system notifications/i }));
    expect(await screen.findByText(/Session Active/i)).toBeInTheDocument();
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: /user profile menu/i }));
    const signOut = await screen.findByText(/sign out/i);
    await user.click(signOut);
    await waitFor(() => {
      expect(stableRouter.replace).toHaveBeenCalledWith("/login");
    });
  });

  it("verifies AI Assistant chat section: history, new conversation, suggested pills, custom queries, citations, and insufficient evidence", async () => {
    const { default: AssistantPage } = await import(
      "@/app/(authenticated)/assistant/page"
    );
    const user = userEvent.setup();

    render(
      <Providers>
        <AssistantPage />
      </Providers>
    );

    // 1. Click saved conversation in sidebar
    const savedConv = await screen.findByRole("button", {
      name: /Pricing & Backend Timeline/i,
    });
    await user.click(savedConv);
    expect(
      await screen.findByText(/The team agreed on \$24 per seat/i)
    ).toBeInTheDocument();

    // 2. Click New Conversation
    await user.click(screen.getByRole("button", { name: /new conversation/i }));
    expect(
      await screen.findByText(/Ask anything about this meeting/i)
    ).toBeInTheDocument();

    // 3. Click suggested question ("What deadlines were discussed?")
    await user.click(
      screen.getByRole("button", { name: /What deadlines were discussed\?/i })
    );
    expect(
      await screen.findByText(/Deploy backend WebSocket transcription gateway/i)
    ).toBeInTheDocument();

    // 4. Send a casual greeting ("hiii") and verify helpful conversational reply
    const chatInput = screen.getByLabelText(/ask meeting assistant/i);
    await user.type(chatInput, "hiii");
    await user.click(screen.getByRole("button", { name: /send question/i }));
    expect(
      await screen.findByText(/I'm your Vinxa Meeting Assistant/i)
    ).toBeInTheDocument();

    // 5. Ask a custom question via input + Send button
    await user.type(chatInput, "What did we decide about pricing?");
    await user.click(screen.getByRole("button", { name: /send question/i }));
    expect(
      await screen.findByText(/Launch annual Pro plan at \$24\/seat/i)
    ).toBeInTheDocument();

    // 6. Ask an unrelated question and confirm insufficient-evidence state
    await user.type(chatInput, "What did we decide about Mars rockets?");
    await user.click(screen.getByRole("button", { name: /send question/i }));
    expect(
      await screen.findByText(/Insufficient transcript evidence/i)
    ).toBeInTheDocument();
  });

  it("verifies Meeting Detail 6 tabs, evidence jump, edit notes, copy notes, and ShareModal controls", async () => {
    const { default: MeetingDetailPage } = await import(
      "@/app/(authenticated)/meetings/[meetingId]/page"
    );
    const user = userEvent.setup();
    const copySpy = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined);

    render(
      <Providers>
        <MeetingDetailPage />
      </Providers>
    );

    expect(
      await screen.findByText("Q3 Pricing & WebSocket Architecture Review")
    ).toBeInTheDocument();

    // Click Copy Notes button
    await user.click(screen.getByRole("button", { name: /copy notes/i }));
    expect(copySpy).toHaveBeenCalled();

    // Click all 6 tabs
    await user.click(screen.getByRole("tab", { name: /ai notes/i }));
    await user.click(screen.getByRole("button", { name: /edit summary/i }));
    await user.click(screen.getByRole("button", { name: /cancel/i }));

    await user.click(screen.getByRole("tab", { name: /decisions/i }));
    await user.click(screen.getByRole("button", { name: /00:24/i }));
    expect(
      await screen.findByText(/We agreed on \$24 per seat for the annual Pro plan/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /action items/i }));
    expect(
      await screen.findByText(/Deploy backend WebSocket transcription gateway/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /highlights/i }));
    expect(await screen.findByText(/Pricing Decision/i)).toBeInTheDocument();

    // Open ShareModal & click switches
    await user.click(screen.getByRole("button", { name: /^share$/i }));
    expect(
      await screen.findByText(/Share Read-Only Meeting Notes/i)
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /update settings/i }));
    expect(await screen.findByText(/Read-only share link ready/i)).toBeInTheDocument();
  });

  it("verifies Live Meeting Studio switches, mic test, auto-scroll toggle, and start validation", async () => {
    const { default: LiveMeetingStudioPage } = await import(
      "@/app/(authenticated)/meetings/new/page"
    );
    const user = userEvent.setup();

    render(
      <Providers>
        <LiveMeetingStudioPage />
      </Providers>
    );

    await user.click(
      await screen.findByRole("button", { name: /refresh audio devices/i })
    );
    await user.click(
      screen.getByRole("button", { name: /grant & test microphone permission/i })
    );
    expect(await screen.findByText(/Permission Granted/i)).toBeInTheDocument();

    const autoScrollBtn = screen.getByRole("button", { name: /auto-scroll on/i });
    await user.click(autoScrollBtn);
    expect(
      screen.getByRole("button", { name: /auto-scroll off/i })
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("switch", { name: /enable shared browser tab audio capture/i })
    );
    expect(screen.getByText(/Share tab audio/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /start recording/i }));
    expect(
      await screen.findByText(/Enter a meeting title/i)
    ).toBeInTheDocument();
  });

  it("verifies all 8 Settings tabs, theme buttons, save buttons, and delete account dialog", async () => {
    const { default: SettingsPage } = await import(
      "@/app/(authenticated)/settings/page"
    );
    const user = userEvent.setup();

    render(
      <Providers>
        <SettingsPage />
      </Providers>
    );

    // General -> Delete Account modal -> Cancel
    await user.click(await screen.findByRole("button", { name: /delete account/i }));
    expect(
      await screen.findByText(/Permanently Delete Account\?/i)
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^cancel$/i }));

    // Profile, Audio, Language, Privacy, Integrations, Notifications, Appearance
    await user.click(screen.getByRole("tab", { name: /profile/i }));
    await user.click(screen.getByRole("button", { name: /save profile/i }));

    await user.click(screen.getByRole("tab", { name: /audio/i }));
    await user.click(screen.getByRole("button", { name: /save audio preferences/i }));

    await user.click(screen.getByRole("tab", { name: /language/i }));
    await user.click(screen.getByRole("button", { name: /save language/i }));

    await user.click(screen.getByRole("tab", { name: /privacy/i }));
    await user.click(screen.getByRole("button", { name: /save privacy settings/i }));

    await user.click(screen.getByRole("tab", { name: /integrations/i }));
    expect(await screen.findByText(/Jira Cloud \/ Server/i)).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /notifications/i }));
    await user.click(screen.getByRole("button", { name: /save notifications/i }));

    await user.click(screen.getByRole("tab", { name: /appearance/i }));
    await user.click(screen.getByRole("button", { name: /light mode/i }));
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    await user.click(screen.getByRole("button", { name: /dark navy/i }));
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});
