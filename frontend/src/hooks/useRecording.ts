"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { WS_TRANSPORT } from "@/constants/config";

export type RecordingStatus =
  | "idle"
  | "requesting_permissions"
  | "recording"
  | "paused"
  | "stopping"
  | "error";

export type PermissionStateStatus = "unknown" | "granted" | "denied" | "prompt";

export interface AudioInputDevice {
  deviceId: string;
  label: string;
}

export interface InterruptedRecordingSnapshot {
  meetingId: string;
  title: string;
  elapsedSeconds: number;
  updatedAt: string;
}

const INTERRUPTED_STORAGE_KEY = "vinxa_active_recording_meta";

function downsampleToInt16Pcm(
  input: Float32Array,
  inputSampleRate: number,
  targetSampleRate = 16000
): Int16Array {
  if (inputSampleRate <= 0 || input.length === 0) {
    return new Int16Array(0);
  }
  if (inputSampleRate === targetSampleRate) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i += 1) {
      const clamped = Math.max(-1, Math.min(1, input[i]));
      out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    }
    return out;
  }
  const ratio = inputSampleRate / targetSampleRate;
  const outputLength = Math.max(1, Math.floor(input.length / ratio));
  const out = new Int16Array(outputLength);
  for (let i = 0; i < outputLength; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j += 1) {
      sum += input[j];
      count += 1;
    }
    const sample =
      count > 0 ? sum / count : input[Math.min(start, input.length - 1)];
    const clamped = Math.max(-1, Math.min(1, sample));
    out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  return out;
}

export function readInterruptedRecording(): InterruptedRecordingSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(INTERRUPTED_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as InterruptedRecordingSnapshot;
  } catch {
    return null;
  }
}

export function clearInterruptedRecording(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(INTERRUPTED_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export interface StartRecordingOptions {
  meetingId: string;
  title: string;
  micEnabled: boolean;
  tabEnabled: boolean;
  micDeviceId?: string;
  onAudioChunk: (chunk: Blob, seq: number, source: "mic" | "tab" | "mixed") => void;
  onInterrupted?: (reason: string) => void;
}

export function useRecording() {
  const [status, setStatus] = useState<RecordingStatus>("idle");
  const [devices, setDevices] = useState<AudioInputDevice[]>([]);
  const [selectedMicId, setSelectedMicId] = useState<string>("");
  const [micPermission, setMicPermission] =
    useState<PermissionStateStatus>("unknown");
  const [micActive, setMicActive] = useState<boolean>(false);
  const [tabActive, setTabActive] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [waveformBars, setWaveformBars] = useState<number[]>(() =>
    Array.from({ length: 24 }, () => 4)
  );
  const [deviceError, setDeviceError] = useState<string | null>(null);
  const [tabWarning, setTabWarning] = useState<string | null>(null);

  const micStreamRef = useRef<MediaStream | null>(null);
  const tabStreamRef = useRef<MediaStream | null>(null);
  const mixedStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const silentGainRef = useRef<GainNode | null>(null);
  const usePcmStreamRef = useRef<boolean>(false);
  const isPausedRef = useRef<boolean>(false);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const seqRef = useRef<number>(0);
  const activeMetaRef = useRef<{ meetingId: string; title: string } | null>(null);

  const refreshDevices = useCallback(async () => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.enumerateDevices
    ) {
      setDeviceError(
        "Browser audio capture APIs are not supported in this environment."
      );
      return [];
    }

    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const inputs = list
        .filter((d) => d.kind === "audioinput")
        .map((d, index) => ({
          deviceId: d.deviceId,
          label: d.label || `Microphone ${index + 1}`,
        }));
      setDevices(inputs);
      if (inputs.length > 0 && !selectedMicId) {
        setSelectedMicId(inputs[0].deviceId);
      }
      return inputs;
    } catch {
      setDeviceError("Could not enumerate audio input devices.");
      return [];
    }
  }, [selectedMicId]);

  useEffect(() => {
    void refreshDevices();

    if (typeof navigator !== "undefined" && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "microphone" as PermissionName })
        .then((perm) => {
          setMicPermission(perm.state as PermissionStateStatus);
          perm.onchange = () => {
            setMicPermission(perm.state as PermissionStateStatus);
            if (perm.state === "granted") {
              void refreshDevices();
            }
          };
        })
        .catch(() => {
          // Permissions API may not support microphone query in Safari
        });
    }

    const handleDeviceChange = () => {
      void refreshDevices();
    };
    navigator.mediaDevices?.addEventListener?.("devicechange", handleDeviceChange);
    return () => {
      navigator.mediaDevices?.removeEventListener?.(
        "devicechange",
        handleDeviceChange
      );
    };
  }, [refreshDevices]);

  const stopMeterLoop = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setAudioLevel(0);
    setWaveformBars(Array.from({ length: 24 }, () => 4));
  }, []);

  const startMeterLoop = useCallback((analyser: AnalyserNode) => {
    const data = new Uint8Array(analyser.frequencyBinCount);
    const tick = () => {
      analyser.getByteFrequencyData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i += 1) {
        sum += data[i];
      }
      const avg = data.length ? sum / data.length : 0;
      setAudioLevel(Math.min(100, Math.round((avg / 140) * 100)));

      const step = Math.max(1, Math.floor(data.length / 24));
      const bars: number[] = [];
      for (let i = 0; i < 24; i += 1) {
        const val = data[i * step] ?? 0;
        bars.push(Math.max(6, Math.min(100, Math.round((val / 255) * 100))));
      }
      setWaveformBars(bars);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const stopAllStreams = useCallback(() => {
    stopMeterLoop();
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore already stopped
      }
    }
    recorderRef.current = null;

    if (scriptProcessorRef.current) {
      scriptProcessorRef.current.onaudioprocess = null;
      try {
        scriptProcessorRef.current.disconnect();
      } catch {
        // Ignore already disconnected
      }
      scriptProcessorRef.current = null;
    }
    if (silentGainRef.current) {
      try {
        silentGainRef.current.disconnect();
      } catch {
        // Ignore already disconnected
      }
      silentGainRef.current = null;
    }
    usePcmStreamRef.current = false;
    isPausedRef.current = false;

    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    tabStreamRef.current?.getTracks().forEach((t) => t.stop());
    mixedStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    tabStreamRef.current = null;
    mixedStreamRef.current = null;

    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      void audioCtxRef.current.close();
    }
    audioCtxRef.current = null;
    analyserRef.current = null;
    setMicActive(false);
    setTabActive(false);
  }, [stopMeterLoop]);

  const requestMicTest = useCallback(async () => {
    setDeviceError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setDeviceError("Microphone capture requires a secure browser context (HTTPS or localhost).");
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: selectedMicId ? { deviceId: { exact: selectedMicId } } : true,
      });
      setMicPermission("granted");
      await refreshDevices();
      stream.getTracks().forEach((t) => t.stop());
      return true;
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setMicPermission("denied");
        setDeviceError(
          "Microphone permission was denied. Allow microphone access in your browser site settings and retry."
        );
      } else if (name === "NotFoundError") {
        setDeviceError("No microphone device was detected on your system.");
      } else {
        setDeviceError("Unable to access the selected microphone device.");
      }
      return false;
    }
  }, [refreshDevices, selectedMicId]);

  const startRecording = useCallback(
    async (options: StartRecordingOptions): Promise<boolean> => {
      setDeviceError(null);
      setTabWarning(null);

      if (!options.micEnabled && !options.tabEnabled) {
        setDeviceError("Enable at least one audio source (Microphone or Shared Browser Tab).");
        return false;
      }

      if (!navigator.mediaDevices) {
        setDeviceError("MediaDevices API is unavailable in this browser.");
        return false;
      }

      stopAllStreams();
      setStatus("requesting_permissions");
      seqRef.current = 0;
      setElapsedSeconds(0);

      let micStream: MediaStream | null = null;
      let tabStream: MediaStream | null = null;

      try {
        if (options.micEnabled) {
          micStream = await navigator.mediaDevices.getUserMedia({
            audio: options.micDeviceId
              ? {
                  deviceId: { exact: options.micDeviceId },
                  echoCancellation: true,
                  noiseSuppression: true,
                  autoGainControl: true,
                }
              : {
                  echoCancellation: true,
                  noiseSuppression: true,
                  autoGainControl: true,
                },
          });
          micStreamRef.current = micStream;
          setMicPermission("granted");
          setMicActive(true);
          await refreshDevices();
        }

        if (options.tabEnabled) {
          if (!navigator.mediaDevices.getDisplayMedia) {
            throw new Error("Browser tab audio sharing is not supported in this browser.");
          }
          tabStream = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: true,
          });
          tabStreamRef.current = tabStream;

          const tabAudioTracks = tabStream.getAudioTracks();
          if (tabAudioTracks.length === 0) {
            tabStream.getTracks().forEach((t) => t.stop());
            tabStreamRef.current = null;
            setTabActive(false);
            setTabWarning(
              'No tab audio track was shared. When choosing a Chrome/Edge tab, enable the "Share tab audio" toggle.'
            );
            if (!micStream) {
              setStatus("error");
              setDeviceError(
                'Shared display had no audio track. Re-try and check "Share tab audio", or enable your microphone.'
              );
              return false;
            }
          } else {
            setTabActive(true);
            tabAudioTracks[0].onended = () => {
              setTabActive(false);
              setTabWarning("Shared browser tab audio ended.");
              options.onInterrupted?.("Shared browser tab capture was stopped.");
            };
          }
        }

        const AudioContextCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        const audioCtx = new AudioContextCtor();
        audioCtxRef.current = audioCtx;
        if (audioCtx.state === "suspended" && typeof audioCtx.resume === "function") {
          await audioCtx.resume();
        }
        const destination = audioCtx.createMediaStreamDestination();
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;
        analyserRef.current = analyser;

        const usePcmStreaming =
          WS_TRANSPORT === "native" &&
          typeof audioCtx.createScriptProcessor === "function";

        let pcmProcessor: ScriptProcessorNode | null = null;
        if (usePcmStreaming) {
          pcmProcessor = audioCtx.createScriptProcessor(4096, 1, 1);
          scriptProcessorRef.current = pcmProcessor;
          usePcmStreamRef.current = true;
          isPausedRef.current = false;

          if (typeof audioCtx.createGain === "function") {
            const silentGain = audioCtx.createGain();
            silentGain.gain.value = 0;
            silentGainRef.current = silentGain;
            pcmProcessor.connect(silentGain);
            silentGain.connect(audioCtx.destination);
          } else {
            pcmProcessor.connect(audioCtx.destination);
          }
        }

        if (micStream && micStream.getAudioTracks().length > 0) {
          const micSource = audioCtx.createMediaStreamSource(micStream);
          micSource.connect(destination);
          micSource.connect(analyser);
          if (pcmProcessor) {
            micSource.connect(pcmProcessor);
          }

          micStream.getAudioTracks()[0].onended = () => {
            setMicActive(false);
            setDeviceError("Microphone disconnected during recording.");
            options.onInterrupted?.("Microphone audio track ended unexpectedly.");
          };
        }

        if (tabStream && tabStream.getAudioTracks().length > 0) {
          const tabAudioOnly = new MediaStream(tabStream.getAudioTracks());
          const tabSource = audioCtx.createMediaStreamSource(tabAudioOnly);
          tabSource.connect(destination);
          tabSource.connect(analyser);
          if (pcmProcessor) {
            tabSource.connect(pcmProcessor);
          }
        }

        mixedStreamRef.current = destination.stream;
        startMeterLoop(analyser);

        const sourceLabel: "mic" | "tab" | "mixed" =
          micStream && tabStream?.getAudioTracks().length
            ? "mixed"
            : tabStream?.getAudioTracks().length
            ? "tab"
            : "mic";

        if (pcmProcessor) {
          pcmProcessor.onaudioprocess = (event) => {
            if (isPausedRef.current) return;
            const channelData = event.inputBuffer.getChannelData(0);
            const pcm = downsampleToInt16Pcm(
              channelData,
              audioCtx.sampleRate,
              16000
            );
            if (pcm.length === 0) return;
            seqRef.current += 1;
            const blob = new Blob([pcm.buffer as ArrayBuffer], {
              type: "audio/pcm",
            });
            options.onAudioChunk(blob, seqRef.current, sourceLabel);
          };
        } else {
          const preferredMime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
            ? "audio/webm;codecs=opus"
            : MediaRecorder.isTypeSupported("audio/webm")
            ? "audio/webm"
            : "";

          const recorder = preferredMime
            ? new MediaRecorder(destination.stream, { mimeType: preferredMime })
            : new MediaRecorder(destination.stream);

          recorderRef.current = recorder;

          recorder.ondataavailable = (evt) => {
            if (evt.data && evt.data.size > 0) {
              seqRef.current += 1;
              options.onAudioChunk(evt.data, seqRef.current, sourceLabel);
            }
          };

          recorder.onerror = () => {
            setDeviceError("MediaRecorder encountered an audio encoding error.");
            setStatus("error");
          };

          recorder.start(1000);
        }
        setStatus("recording");
        activeMetaRef.current = {
          meetingId: options.meetingId,
          title: options.title,
        };

        timerRef.current = window.setInterval(() => {
          setElapsedSeconds((prev) => {
            const next = prev + 1;
            if (activeMetaRef.current) {
              try {
                window.sessionStorage.setItem(
                  INTERRUPTED_STORAGE_KEY,
                  JSON.stringify({
                    meetingId: activeMetaRef.current.meetingId,
                    title: activeMetaRef.current.title,
                    elapsedSeconds: next,
                    updatedAt: new Date().toISOString(),
                  } satisfies InterruptedRecordingSnapshot)
                );
              } catch {
                // Ignore
              }
            }
            return next;
          });
        }, 1000);

        return true;
      } catch (err) {
        stopAllStreams();
        setStatus("error");
        const name = err instanceof DOMException ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          if (options.micEnabled) setMicPermission("denied");
          setDeviceError(
            "Audio capture permission was denied or cancelled. Grant access and try again."
          );
        } else if (name === "NotFoundError") {
          setDeviceError("Selected microphone device was not found.");
        } else {
          setDeviceError(
            err instanceof Error
              ? err.message
              : "Failed to start audio capture."
          );
        }
        return false;
      }
    },
    [refreshDevices, startMeterLoop, stopAllStreams]
  );

  const pauseRecording = useCallback(() => {
    if (
      recorderRef.current?.state === "recording" ||
      (usePcmStreamRef.current && !isPausedRef.current)
    ) {
      if (recorderRef.current?.state === "recording") {
        recorderRef.current.pause();
      }
      isPausedRef.current = true;
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      stopMeterLoop();
      setStatus("paused");
    }
  }, [stopMeterLoop]);

  const resumeRecording = useCallback(() => {
    if (
      recorderRef.current?.state === "paused" ||
      (usePcmStreamRef.current && isPausedRef.current)
    ) {
      if (recorderRef.current?.state === "paused") {
        recorderRef.current.resume();
      }
      isPausedRef.current = false;
      if (analyserRef.current) {
        startMeterLoop(analyserRef.current);
      }
      timerRef.current = window.setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
      setStatus("recording");
    }
  }, [startMeterLoop]);

  const stopRecording = useCallback((): number => {
    setStatus("stopping");
    const finalElapsed = elapsedSeconds;
    stopAllStreams();
    activeMetaRef.current = null;
    clearInterruptedRecording();
    setStatus("idle");
    return finalElapsed;
  }, [elapsedSeconds, stopAllStreams]);

  useEffect(() => {
    return () => {
      stopAllStreams();
    };
  }, [stopAllStreams]);

  return {
    status,
    devices,
    selectedMicId,
    setSelectedMicId,
    micPermission,
    micActive,
    tabActive,
    elapsedSeconds,
    audioLevel,
    waveformBars,
    deviceError,
    tabWarning,
    refreshDevices,
    requestMicTest,
    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecording,
    clearErrors: () => {
      setDeviceError(null);
      setTabWarning(null);
    },
  };
}
