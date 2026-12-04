"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { User } from "@/types";
import { ApiError, subscribeAuthExpired } from "@/services/api";
import {
  authService,
  type LoginPayload,
  type RegisterPayload,
} from "@/services/auth.service";
import { isDemoMode } from "@/services/demo.store";
import { useCapabilities } from "./CapabilityContext";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  sessionExpired: boolean;
  isAuthenticated: boolean;
  isDemoSession: boolean;
  login: (payload: LoginPayload) => Promise<User>;
  loginDemo: (custom?: { name?: string; email?: string }) => User;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  completeOnboarding: (micPermissionGranted?: boolean) => Promise<void>;
  clearSessionExpiredFlag: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [sessionExpired, setSessionExpired] = useState<boolean>(false);
  const { reportEndpointError, refreshCapabilities } = useCapabilities();

  const refreshSession = useCallback(async () => {
    setLoading(true);
    try {
      const currentUser = await authService.getSession();
      setUser(currentUser);
      setSessionExpired(false);
    } catch (err) {
      setUser(null);
      if (err instanceof ApiError) {
        reportEndpointError("auth", err, "/auth/me");
      }
    } finally {
      setLoading(false);
    }
  }, [reportEndpointError]);

  useEffect(() => {
    void refreshSession();
    const unsub = subscribeAuthExpired(() => {
      setUser(null);
      setSessionExpired(true);
    });
    return unsub;
  }, [refreshSession]);

  const login = useCallback(
    async (payload: LoginPayload) => {
      try {
        const loggedInUser = await authService.login(payload);
        setUser(loggedInUser);
        setSessionExpired(false);
        return loggedInUser;
      } catch (err) {
        reportEndpointError("auth", err, "/auth/login");
        throw err;
      }
    },
    [reportEndpointError]
  );

  const loginDemo = useCallback(
    (custom?: { name?: string; email?: string }) => {
      const demoUser = authService.loginDemo(custom);
      setUser(demoUser);
      setSessionExpired(false);
      void refreshCapabilities();
      return demoUser;
    },
    [refreshCapabilities]
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      try {
        const createdUser = await authService.register(payload);
        setUser(createdUser);
        setSessionExpired(false);
        return createdUser;
      } catch (err) {
        reportEndpointError("auth", err, "/auth/register");
        throw err;
      }
    },
    [reportEndpointError]
  );

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Clear local session state even if server logout failed
    } finally {
      setUser(null);
      setSessionExpired(false);
    }
  }, []);

  const completeOnboarding = useCallback(
    async (micPermissionGranted?: boolean) => {
      try {
        const updated = await authService.completeOnboarding(micPermissionGranted);
        setUser(updated);
      } catch (err) {
        // Optimistically dismiss only in current state if endpoint unavailable, otherwise rethrow
        if (err instanceof ApiError && err.isEndpointUnavailable) {
          setUser((prev) =>
            prev
              ? {
                  ...prev,
                  onboardingCompleted: true,
                  micPermissionGranted:
                    micPermissionGranted ?? prev.micPermissionGranted,
                }
              : prev
          );
          return;
        }
        throw err;
      }
    },
    []
  );

  const clearSessionExpiredFlag = useCallback(() => {
    setSessionExpired(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        sessionExpired,
        isAuthenticated: Boolean(user),
        isDemoSession: Boolean(user && isDemoMode()),
        login,
        loginDemo,
        register,
        logout,
        refreshSession,
        completeOnboarding,
        clearSessionExpiredFlag,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuthContext must be used inside AuthProvider");
  }
  return ctx;
}
