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
  const nativeStreamingReadyRef = useRef<boolean>(false);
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
    nativeStreamingReadyRef.current = false;
  }, []);

  const connectNative = useCallback(
    (
      meetingId: string,
      joinPayload: { language?: string; sources: { mic: boolean; tab: boolean } },
      attempt = 0
    ) => {
      const base = WS_BASE_URL.replace(/^http/, "ws").replace(/\/$/, "");
      const token = getAccessToken();
      const url = `${base}/ws/meetings/${encodeURIComponent(meetingId)}`;
      const protocols = token
        ? ["vinxa.v1", `bearer.${token}`]
        : ["vinxa.v1"];

      setState(attempt > 0 ? "reconnecting" : "connecting");
      const ws = new WebSocket(url, protocols);
      ws.binaryType = "arraybuffer";
      nativeWsRef.current = ws;

      ws.onopen = () => {
        nativeStreamingReadyRef.current = false;
        setState("connected");
        setReconnectAttempt(0);
        setLastError(null);
        ws.send(
          JSON.stringify({
            type: "audio.start",
            format: { encoding: "linear16", sampleRate: 16000, channels: 1 },
          })
        );
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data)) as {
            event?: string;
            type?: string;
            payload?: unknown;
            segment?: unknown;
            segments?: Array<{
              id?: string;
              text?: string;
              speaker?: number | string | null;
              speakerLabel?: string | null;
              startMs?: number;
              endMs?: number;
            }>;
            text?: string;
            speaker?: number | string | null;
            speakerLabel?: string | null;
            startMs?: number;
            endMs?: number;
            id?: string;
            tempId?: string;
            meetingId?: string;
            sessionId?: string;
            status?: WsMeetingStatusPayload["status"];
            message?: string;
          };
          const evtName = msg.type || msg.event || "";
          const payload = msg.payload ?? msg;

          if (evtName === "session:ready" || evtName === "session.ready") {
            handlersRef.current.onSessionReady?.(
              payload as { meetingId: string; sessionId: string }
            );
          } else if (evtName === "audio.started") {
            nativeStreamingReadyRef.current = true;
          } else if (evtName === "audio.stopped") {
            nativeStreamingReadyRef.current = false;
          } else if (
            evtName === "transcript:interim" ||
            evtName === "transcript.interim"
          ) {
            const firstSeg = Array.isArray(msg.segments)
              ? msg.segments[0]
              : undefined;
            const combinedText = Array.isArray(msg.segments)
              ? msg.segments.map((s) => s.text || "").join(" ").trim()
              : undefined;
            const p = (firstSeg ?? payload) as WsTranscriptPayload & {
              startMs?: number;
              speakerLabel?: string;
            };
            const text = combinedText ?? p.text;
            if (!text) return;
            handlersRef.current.onInterimTranscript?.({
              ...p,
              text,
              id: p.id || `interim-${Date.now()}`,
              speaker:
                p.speakerLabel ||
                (typeof p.speaker === "string"
                  ? p.speaker
                  : p.speaker != null
                  ? `Speaker ${Number(p.speaker) + 1}`
                  : "Speaker"),
              startTime:
                typeof p.startTime === "number"
                  ? p.startTime
                  : Math.round((p.startMs ?? 0) / 1000),
            });
          } else if (
            evtName === "transcript:final" ||
            evtName === "transcript.final"
          ) {
            const rawSeg = (msg.segment ?? payload) as WsTranscriptPayload & {
              startMs?: number;
              endMs?: number;
              speakerLabel?: string;
            };
            handlersRef.current.onFinalTranscript?.({
              ...rawSeg,
              id: rawSeg.id || `seg-${Date.now()}`,
              speaker:
                rawSeg.speakerLabel ||
                (typeof rawSeg.speaker === "string"
                  ? rawSeg.speaker
                  : rawSeg.speaker != null
                  ? `Speaker ${Number(rawSeg.speaker) + 1}`
                  : "Speaker"),
              startTime:
                typeof rawSeg.startTime === "number"
                  ? rawSeg.startTime
                  : Math.round((rawSeg.startMs ?? 0) / 1000),
              endTime:
                typeof rawSeg.endTime === "number"
                  ? rawSeg.endTime
                  : rawSeg.endMs
                  ? Math.round(rawSeg.endMs / 1000)
                  : undefined,
            });
          } else if (
            evtName === "highlight:created" ||
            evtName === "highlight.created"
          ) {
            handlersRef.current.onHighlightCreated?.(
              payload as WsHighlightPayload
            );
          } else if (
            evtName === "meeting:status" ||
            evtName === "meeting.status"
          ) {
            handlersRef.current.onMeetingStatus?.(
              payload as WsMeetingStatusPayload
            );
          } else if (evtName === "error") {
            const p = payload as { message: string; recoverable?: boolean };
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
      if (
        event === "audio:chunk" &&
        payload &&
        typeof payload === "object" &&
        "data" in payload
      ) {
        if (!nativeStreamingReadyRef.current) {
          return false;
        }
        const data = (payload as { data: ArrayBuffer }).data;
        nativeWsRef.current.send(data);
        return true;
      }
      if (event === "meeting:pause") {
        nativeWsRef.current.send(JSON.stringify({ type: "audio.pause" }));
        return true;
      }
      if (event === "meeting:resume") {
        nativeWsRef.current.send(JSON.stringify({ type: "audio.resume" }));
        return true;
      }
      if (event === "meeting:stop") {
        nativeWsRef.current.send(JSON.stringify({ type: "audio.stop" }));
        return true;
      }
      if (
        event === "meeting:highlight" &&
        payload &&
        typeof payload === "object"
      ) {
        const p = payload as { timestampSeconds?: number; label?: string };
        nativeWsRef.current.send(
          JSON.stringify({
            type: "highlight.add",
            timestampMs: Math.max(0, Math.round((p.timestampSeconds ?? 0) * 1000)),
            note: p.label || "Highlight",
          })
        );
        return true;
      }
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
