import type { User } from "@/types";
import {
  apiClient,
  clearAccessToken,
  setAccessToken,
  setRefreshToken,
} from "./api";
import {
  disableDemoMode,
  enableDemoMode,
  getDemoUser,
  isDemoMode,
} from "./demo.store";

export interface AuthResponse {
  user: User;
  accessToken?: string;
  token?: string;
  refreshToken?: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  acceptPrivacy: boolean;
  recordingConsentAck: boolean;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export const authService = {
  async login(payload: LoginPayload): Promise<User> {
    const res = await apiClient.post<AuthResponse>("/auth/login", payload);
    const token = res.data.token ?? res.data.accessToken;
    if (token) setAccessToken(token);
    if (res.data.refreshToken) setRefreshToken(res.data.refreshToken);
    return res.data.user;
  },

  loginDemo(custom?: { name?: string; email?: string }): User {
    clearAccessToken();
    return enableDemoMode(custom);
  },

  async register(payload: RegisterPayload): Promise<User> {
    const res = await apiClient.post<AuthResponse>("/auth/register", {
      name: payload.name,
      email: payload.email,
      password: payload.password,
      acceptPrivacyPolicy: payload.acceptPrivacy,
      recordingConsentDefault: payload.recordingConsentAck,
    });
    const token = res.data.token ?? res.data.accessToken;
    if (token) setAccessToken(token);
    if (res.data.refreshToken) setRefreshToken(res.data.refreshToken);
    return res.data.user;
  },

  async logout(): Promise<void> {
    if (isDemoMode()) {
      disableDemoMode();
      clearAccessToken();
      return;
    }
    try {
      await apiClient.post("/auth/logout");
    } finally {
      clearAccessToken();
    }
  },

  async getSession(): Promise<User | null> {
    if (isDemoMode()) {
      return getDemoUser();
    }
    const res = await apiClient.get<{ user: User }>("/auth/me");
    return res.data.user ?? null;
  },

  async forgotPassword(email: string): Promise<{ message: string }> {
    const res = await apiClient.post<{ message: string }>(
      "/auth/forgot-password",
      { email }
    );
    return res.data;
  },

  async resetPassword(
    token: string,
    password: string
  ): Promise<{ message: string }> {
    const res = await apiClient.post<{ message: string }>(
      "/auth/reset-password",
      { token, password }
    );
    return res.data;
  },

  async completeOnboarding(micPermissionGranted?: boolean): Promise<User> {
    const res = await apiClient.post<{ user: User }>("/users/me/onboarding", {
      onboardingCompleted: true,
      recordingConsentDefault: micPermissionGranted ?? true,
    });
    return res.data.user;
  },
};
