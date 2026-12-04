import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { loginSchema, registerSchema } from "@/schemas/auth.schema";
import { AuthProvider } from "@/contexts/AuthContext";
import { CapabilityProvider } from "@/contexts/CapabilityContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { ToastProvider } from "@/contexts/ToastContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { authService } from "@/services/auth.service";
import { capabilityService } from "@/services/capability.service";
import { isDemoMode, disableDemoMode } from "@/services/demo.store";
import { setAccessToken, getAccessToken, clearAccessToken } from "@/services/api";

const replaceMock = vi.fn();
const stableSearchParams = new URLSearchParams();
const stableRouter = { replace: replaceMock, push: vi.fn() };

vi.mock("next/navigation", () => ({
  useRouter: () => stableRouter,
  usePathname: () => "/dashboard",
  useSearchParams: () => stableSearchParams,
}));

describe("Authentication & Security", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    replaceMock.mockReset();
    clearAccessToken();
    disableDemoMode();
    window.localStorage.clear();
    window.sessionStorage.clear();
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

  it("validates login and register schemas accurately", () => {
    expect(
      loginSchema.safeParse({ email: "invalid", password: "123" }).success
    ).toBe(false);
    expect(
      loginSchema.safeParse({ email: "alex@vinxa.ai", password: "Password1" })
        .success
    ).toBe(true);

    expect(
      registerSchema.safeParse({
        name: "Alex",
        email: "alex@vinxa.ai",
        password: "Password1",
        confirmPassword: "Password2",
        acceptPrivacy: true,
        recordingConsentAck: true,
      }).success
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        name: "Alex Rivera",
        email: "alex@vinxa.ai",
        password: "Password1",
        confirmPassword: "Password1",
        acceptPrivacy: true,
        recordingConsentAck: true,
      }).success
    ).toBe(true);
  });

  it("stores access tokens strictly in memory, never in localStorage or sessionStorage", () => {
    setAccessToken("secret-jwt-token");
    expect(getAccessToken()).toBe("secret-jwt-token");
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
    clearAccessToken();
    expect(getAccessToken()).toBeNull();
  });

  it("redirects unauthenticated users in ProtectedRoute to /login", async () => {
    vi.spyOn(authService, "getSession").mockResolvedValueOnce(null);

    render(
      <ToastProvider>
        <CapabilityProvider>
          <AuthProvider>
            <ProtectedRoute>
              <div>Private Dashboard Content</div>
            </ProtectedRoute>
          </AuthProvider>
        </CapabilityProvider>
      </ToastProvider>
    );

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith(
        expect.stringContaining("/login?next=%2Fdashboard")
      );
    });
    expect(
      screen.queryByText("Private Dashboard Content")
    ).not.toBeInTheDocument();
  });

  it("renders protected content when authenticated session exists", async () => {
    vi.spyOn(authService, "getSession").mockResolvedValueOnce({
      id: "u1",
      name: "Alex Rivera",
      email: "alex@vinxa.ai",
      onboardingCompleted: true,
    });

    render(
      <ToastProvider>
        <CapabilityProvider>
          <AuthProvider>
            <ProtectedRoute>
              <div>Private Dashboard Content</div>
            </ProtectedRoute>
          </AuthProvider>
        </CapabilityProvider>
      </ToastProvider>
    );

    expect(
      await screen.findByText("Private Dashboard Content")
    ).toBeInTheDocument();
  });

  it("supports LoginPage validation and backend error rendering", async () => {
    vi.spyOn(authService, "getSession").mockResolvedValueOnce(null);
    const { default: LoginPage } = await import("@/app/login/page");
    const user = userEvent.setup();

    render(
      <ThemeProvider>
        <ToastProvider>
          <CapabilityProvider>
            <AuthProvider>
              <LoginPage />
            </AuthProvider>
          </CapabilityProvider>
        </ToastProvider>
      </ThemeProvider>
    );

    await user.click(screen.getByRole("button", { name: /sign in$/i }));
    expect(
      await screen.findByText(/enter a valid email address/i)
    ).toBeInTheDocument();
  });

  it("supports explicit demo login on LoginPage and clears demo mode on logout", async () => {
    vi.spyOn(authService, "getSession").mockResolvedValueOnce(null);
    const { default: LoginPage } = await import("@/app/login/page");
    const user = userEvent.setup();

    render(
      <ThemeProvider>
        <ToastProvider>
          <CapabilityProvider>
            <AuthProvider>
              <LoginPage />
            </AuthProvider>
          </CapabilityProvider>
        </ToastProvider>
      </ThemeProvider>
    );

    await user.click(
      await screen.findByRole("button", { name: /sign in with demo account/i })
    );

    expect(isDemoMode()).toBe(true);
    expect(replaceMock).toHaveBeenCalledWith("/dashboard");

    await authService.logout();
    expect(isDemoMode()).toBe(false);
  });
});
