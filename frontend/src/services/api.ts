import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from "axios";
import { API_BASE_URL } from "@/constants/config";

export type ApiErrorCode =
  | "ENDPOINT_UNAVAILABLE"
  | "NETWORK_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "SERVER_ERROR"
  | "UNKNOWN";

export class ApiError extends Error {
  status: number;
  code: ApiErrorCode;
  details?: unknown;
  isEndpointUnavailable: boolean;
  isNetworkError: boolean;

  constructor(params: {
    message: string;
    status: number;
    code: ApiErrorCode;
    details?: unknown;
  }) {
    super(params.message);
    this.name = "ApiError";
    this.status = params.status;
    this.code = params.code;
    this.details = params.details;
    this.isEndpointUnavailable =
      params.code === "ENDPOINT_UNAVAILABLE" ||
      params.status === 404 ||
      params.status === 405 ||
      params.status === 501;
    this.isNetworkError = params.code === "NETWORK_ERROR" || params.status === 0;
  }
}

// Stored strictly in memory (never in localStorage or sessionStorage)
let inMemoryAccessToken: string | null = null;
let inMemoryRefreshToken: string | null = null;
let authExpiredListeners: Array<() => void> = [];
let refreshPromise: Promise<string | null> | null = null;

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setRefreshToken(token: string | null): void {
  inMemoryRefreshToken = token;
}

export function getRefreshToken(): string | null {
  return inMemoryRefreshToken;
}

export function clearAccessToken(): void {
  inMemoryAccessToken = null;
  inMemoryRefreshToken = null;
}

export function subscribeAuthExpired(listener: () => void): () => void {
  authExpiredListeners.push(listener);
  return () => {
    authExpiredListeners = authExpiredListeners.filter((fn) => fn !== listener);
  };
}

function notifyAuthExpired(): void {
  clearAccessToken();
  authExpiredListeners.forEach((fn) => fn());
}

export function normalizeApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{
      message?: string;
      error?: string | { code?: string; message?: string; details?: unknown };
      code?: string;
      details?: unknown;
    }>;

    if (!axiosErr.response) {
      return new ApiError({
        status: 0,
        code: "NETWORK_ERROR",
        message:
          "Unable to reach the Vinxa backend server. Verify the backend is running and NEXT_PUBLIC_API_URL is configured.",
      });
    }

    const { status, data } = axiosErr.response;
    const serverMessage =
      typeof data?.message === "string"
        ? data.message
        : typeof data?.error === "string"
        ? data.error
        : typeof data?.error === "object" &&
          data.error !== null &&
          typeof data.error.message === "string"
        ? data.error.message
        : undefined;

    if (status === 401) {
      return new ApiError({
        status,
        code: "UNAUTHORIZED",
        message: serverMessage || "Your session has expired. Please sign in again.",
        details: data?.details,
      });
    }
    if (status === 403) {
      return new ApiError({
        status,
        code: "FORBIDDEN",
        message: serverMessage || "You do not have permission to perform this action.",
        details: data?.details,
      });
    }
    if (status === 405 || status === 501) {
      return new ApiError({
        status,
        code: "ENDPOINT_UNAVAILABLE",
        message: serverMessage || "This backend endpoint is not implemented yet.",
        details: data?.details,
      });
    }
    if (status === 404) {
      return new ApiError({
        status,
        code: "NOT_FOUND",
        message: serverMessage || "Requested resource or endpoint was not found.",
        details: data?.details,
      });
    }
    if (status === 400 || status === 422) {
      return new ApiError({
        status,
        code: "VALIDATION_ERROR",
        message: serverMessage || "Please check your input and try again.",
        details: data?.details,
      });
    }
    if (status >= 500) {
      return new ApiError({
        status,
        code: "SERVER_ERROR",
        message: serverMessage || "A server error occurred. Please try again later.",
        details: data?.details,
      });
    }

    return new ApiError({
      status,
      code: "UNKNOWN",
      message: serverMessage || axiosErr.message || "Unexpected API error.",
      details: data?.details,
    });
  }

  return new ApiError({
    status: 0,
    code: "UNKNOWN",
    message: error instanceof Error ? error.message : "Unexpected error occurred.",
  });
}

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Separate unauthenticated client for public shared meeting endpoints
export const publicApiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: false,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (inMemoryAccessToken && config.headers) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return config;
});

interface RetryConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalConfig = error.config as RetryConfig | undefined;
    const status = error.response?.status;
    const url = originalConfig?.url || "";

    const isAuthRoute =
      url.includes("/auth/login") ||
      url.includes("/auth/register") ||
      url.includes("/auth/refresh") ||
      url.includes("/auth/forgot-password") ||
      url.includes("/auth/reset-password");

    if (status === 401 && originalConfig && !originalConfig._retry && !isAuthRoute) {
      originalConfig._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post<{ accessToken?: string; token?: string; refreshToken?: string }>(
              `${API_BASE_URL}/auth/refresh`,
              inMemoryRefreshToken ? { refreshToken: inMemoryRefreshToken } : {},
              { withCredentials: true, timeout: 8000 }
            )
            .then((res) => {
              const token = res.data?.token ?? res.data?.accessToken ?? null;
              if (token) setAccessToken(token);
              if (res.data?.refreshToken) setRefreshToken(res.data.refreshToken);
              return token;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }

        const newToken = await refreshPromise;
        if (newToken && originalConfig.headers) {
          originalConfig.headers.Authorization = `Bearer ${newToken}`;
        }
        return apiClient(originalConfig);
      } catch {
        notifyAuthExpired();
        return Promise.reject(normalizeApiError(error));
      }
    }

    return Promise.reject(normalizeApiError(error));
  }
);

publicApiClient.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(normalizeApiError(error))
);
