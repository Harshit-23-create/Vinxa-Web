"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { WS_BASE_URL, WS_TRANSPORT } from "@/constants/config";
import { getAccessToken } from "@/services/api";

export type WsConnectionState =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "error"
  | "unavailable";

export interface WsTranscriptPayload {
  id: string;
  tempId?: string;
  speaker: string;
  text: string;
  startTime: number;
  endTime?: number;
  confidence?: number;
}

export interface WsHighlightPayload {
  id: string;
  timestampSeconds: number;
  label: string;
  segmentId?: string;
  note?: string;
}

export interface WsMeetingStatusPayload {
  meetingId: string;
  status: "recording" | "processing" | "completed" | "partial" | "failed";
  message?: string;
}

export interface UseWebSocketHandlers {
  onSessionReady?: (payload: { meetingId: string; sessionId: string }) => void;
  onInterimTranscript?: (payload: WsTranscriptPayload) => void;
  onFinalTranscript?: (payload: WsTranscriptPayload) => void;
  onHighlightCreated?: (payload: WsHighlightPayload) => void;
  onMeetingStatus?: (payload: WsMeetingStatusPayload) => void;
  onServerError?: (payload: { code?: string; message: string; recoverable?: boolean }) => void;
}

export function useWebSocket(handlers: UseWebSocketHandlers = {}) {
  const [state, setState] = useState<WsConnectionState>("disconnected");
  const [reconnectAttempt, setReconnectAttempt] = useState<number>(0);
  const [lastError, setLastError] = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const nativeWsRef = useRef<WebSocket | null>(null);
  const handlersRef = useRef(handlers);
  const manualCloseRef = useRef(false);
  const reconnectTimerRef = useRef<number | null>(null);

  handlersRef.current = handlers;

  const cleanup = useCallback(() => {
    if (reconnectTimerRef.current) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (socketRef.current) {
      socketRef.current.removeAllListeners();
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    if (nativeWsRef.current) {
      nativeWsRef.current.onopen = null;
      nativeWsRef.current.onmessage = null;
      nativeWsRef.current.onerror = null;
      nativeWsRef.current.onclose = null;
      nativeWsRef.current.close();
      nativeWsRef.current = null;
    }
  }, []);

  const connectNative = useCallback(
    (
      meetingId: string,
      joinPayload: { language?: string; sources: { mic: boolean; tab: boolean } },
      attempt = 0
    ) => {
      const base = WS_BASE_URL.replace(/^http/, "ws").replace(/\/$/, "");
      const token = getAccessToken();
      const qs = token ? `?token=${encodeURIComponent(token)}` : "";
      const url = `${base}/ws/meetings/${encodeURIComponent(meetingId)}${qs}`;

      setState(attempt > 0 ? "reconnecting" : "connecting");
      const ws = new WebSocket(url);
      ws.binaryType = "arraybuffer";
      nativeWsRef.current = ws;

      ws.onopen = () => {
        setState("connected");
        setReconnectAttempt(0);
        setLastError(null);
        ws.send(
          JSON.stringify({
            event: "meeting:join",
            payload: { meetingId, ...joinPayload },
          })
        );
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data)) as {
            event: string;
            payload: unknown;
          };
          if (msg.event === "session:ready") {
            handlersRef.current.onSessionReady?.(
              msg.payload as { meetingId: string; sessionId: string }
            );
          } else if (msg.event === "transcript:interim") {
            handlersRef.current.onInterimTranscript?.(
              msg.payload as WsTranscriptPayload
            );
          } else if (msg.event === "transcript:final") {
            handlersRef.current.onFinalTranscript?.(
              msg.payload as WsTranscriptPayload
            );
          } else if (msg.event === "highlight:created") {
            handlersRef.current.onHighlightCreated?.(
              msg.payload as WsHighlightPayload
            );
          } else if (msg.event === "meeting:status") {
            handlersRef.current.onMeetingStatus?.(
              msg.payload as WsMeetingStatusPayload
            );
          } else if (msg.event === "error") {
            const p = msg.payload as { message: string; recoverable?: boolean };
            setLastError(p.message);
            handlersRef.current.onServerError?.(p);
          }
        } catch {
          // Ignore non-JSON frames
        }
      };

      ws.onerror = () => {
        setLastError(
          "WebSocket connection error. Verify the backend live transcription server is running."
        );
        setState("error");
      };

      ws.onclose = () => {
        if (manualCloseRef.current) {
          setState("disconnected");
          return;
        }
        if (attempt < 5) {
          const nextAttempt = attempt + 1;
          setReconnectAttempt(nextAttempt);
          setState("reconnecting");
          reconnectTimerRef.current = window.setTimeout(() => {
            connectNative(meetingId, joinPayload, nextAttempt);
          }, Math.min(8000, 1000 * 2 ** attempt));
        } else {
          setState("unavailable");
          setLastError("Live transcription WebSocket could not reconnect.");
        }
      };
    },
    []
  );

  const connect = useCallback(
    (
      meetingId: string,
      joinPayload: { language?: string; sources: { mic: boolean; tab: boolean } }
    ) => {
      cleanup();
      manualCloseRef.current = false;
      setLastError(null);
      setReconnectAttempt(0);

      if (WS_TRANSPORT === "native") {
        connectNative(meetingId, joinPayload);
        return;
      }

      setState("connecting");
      const token = getAccessToken();
      const socket = io(`${WS_BASE_URL.replace(/\/$/, "")}/meetings`, {
        transports: ["websocket", "polling"],
        withCredentials: true,
        auth: token ? { token } : undefined,
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 6000,
        timeout: 8000,
      });

      socketRef.current = socket;

      socket.on("connect", () => {
        setState("connected");
        setReconnectAttempt(0);
        setLastError(null);
        socket.emit("meeting:join", { meetingId, ...joinPayload });
      });

      socket.on("session:ready", (payload) => {
        handlersRef.current.onSessionReady?.(payload);
      });

      socket.on("transcript:interim", (payload) => {
        handlersRef.current.onInterimTranscript?.(payload);
      });

      socket.on("transcript:final", (payload) => {
        handlersRef.current.onFinalTranscript?.(payload);
      });

      socket.on("highlight:created", (payload) => {
        handlersRef.current.onHighlightCreated?.(payload);
      });

      socket.on("meeting:status", (payload) => {
        handlersRef.current.onMeetingStatus?.(payload);
      });

      socket.on("error", (payload) => {
        const msg =
          typeof payload === "object" && payload && "message" in payload
            ? String((payload as { message: string }).message)
            : "WebSocket server error.";
        setLastError(msg);
        handlersRef.current.onServerError?.({ message: msg, recoverable: true });
      });

      socket.io.on("reconnect_attempt", (attempt) => {
        setReconnectAttempt(attempt);
        setState("reconnecting");
      });

      socket.io.on("reconnect_failed", () => {
        if (WS_TRANSPORT === "auto" && !manualCloseRef.current) {
          socket.disconnect();
          socketRef.current = null;
          connectNative(meetingId, joinPayload);
          return;
        }
        setState("unavailable");
        setLastError("Unable to establish live WebSocket transcription stream.");
      });

      socket.on("connect_error", (err) => {
        setLastError(err.message || "WebSocket connection failed.");
        setState((prev) => (prev === "reconnecting" ? "reconnecting" : "error"));
      });

      socket.on("disconnect", (reason) => {
        if (manualCloseRef.current || reason === "io client disconnect") {
          setState("disconnected");
        } else {
          setState("reconnecting");
        }
      });
    },
    [cleanup, connectNative]
  );

  const disconnect = useCallback(() => {
    manualCloseRef.current = true;
    cleanup();
    setState("disconnected");
    setReconnectAttempt(0);
  }, [cleanup]);

  const emit = useCallback((event: string, payload: unknown) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit(event, payload);
      return true;
    }
    if (nativeWsRef.current?.readyState === WebSocket.OPEN) {
      nativeWsRef.current.send(JSON.stringify({ event, payload }));
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    return () => {
      manualCloseRef.current = true;
      cleanup();
    };
  }, [cleanup]);

  return {
    state,
    reconnectAttempt,
    lastError,
    connect,
    disconnect,
    emit,
  };
}
