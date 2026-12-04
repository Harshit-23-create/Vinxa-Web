import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { useRecording } from "@/hooks/useRecording";

function createMockTrack() {
  return {
    stop: vi.fn(),
    onended: null as null | (() => void),
  };
}

function createMockStream(audioCount = 1) {
  const audioTracks = Array.from({ length: audioCount }, () => createMockTrack());
  return {
    getAudioTracks: () => audioTracks,
    getTracks: () => audioTracks,
  } as unknown as MediaStream;
}

describe("useRecording — Audio Permissions, Device Selection & Tab Capture", () => {
  beforeEach(() => {
    vi.restoreAllMocks();

    class MockAudioContext {
      state = "running";
      createMediaStreamDestination() {
        return { stream: createMockStream(1) };
      }
      createAnalyser() {
        return {
          fftSize: 128,
          frequencyBinCount: 64,
          getByteFrequencyData: (arr: Uint8Array) => arr.fill(40),
        };
      }
      createMediaStreamSource() {
        return { connect: vi.fn() };
      }
      close() {
        this.state = "closed";
        return Promise.resolve();
      }
    }

    class MockMediaRecorder {
      static isTypeSupported() {
        return true;
      }
      state: "inactive" | "recording" | "paused" = "inactive";
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      onerror: (() => void) | null = null;
      start() {
        this.state = "recording";
      }
      pause() {
        this.state = "paused";
      }
      resume() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
      }
    }

    Object.defineProperty(window, "AudioContext", {
      writable: true,
      value: MockAudioContext,
    });
    Object.defineProperty(globalThis, "MediaRecorder", {
      writable: true,
      value: MockMediaRecorder,
    });
    Object.defineProperty(globalThis, "MediaStream", {
      writable: true,
      value: class {},
    });
  });

  it("enumerates microphone devices and handles permission denial gracefully", async () => {
    const enumerateDevices = vi.fn().mockResolvedValue([
      { kind: "audioinput", deviceId: "mic-1", label: "Studio USB Mic" },
      { kind: "audiooutput", deviceId: "spk-1", label: "Speakers" },
    ]);
    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(new DOMException("Permission denied", "NotAllowedError"));

    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        enumerateDevices,
        getUserMedia,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });

    const { result } = renderHook(() => useRecording());

    await waitFor(() => {
      expect(result.current.devices).toHaveLength(1);
    });
    expect(result.current.devices[0].label).toBe("Studio USB Mic");

    let ok = true;
    await act(async () => {
      ok = await result.current.requestMicTest();
    });
    expect(ok).toBe(false);
    expect(result.current.micPermission).toBe("denied");
    expect(result.current.deviceError).toMatch(/permission was denied/i);
  });

  it("detects missing tab audio track when getDisplayMedia has no audio", async () => {
    const getDisplayMedia = vi
      .fn()
      .mockResolvedValueOnce(createMockStream(0));

    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        enumerateDevices: vi.fn().mockResolvedValue([]),
        getDisplayMedia,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });

    const { result } = renderHook(() => useRecording());

    let started = true;
    await act(async () => {
      started = await result.current.startRecording({
        meetingId: "m1",
        title: "Tab Only Test",
        micEnabled: false,
        tabEnabled: true,
        onAudioChunk: vi.fn(),
      });
    });

    expect(started).toBe(false);
    expect(result.current.tabWarning).toMatch(/Share tab audio/i);
    expect(result.current.status).toBe("error");
  });

  it("starts, pauses, resumes, and stops recording cleanly", async () => {
    const getUserMedia = vi.fn().mockResolvedValue(createMockStream(1));
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        enumerateDevices: vi
          .fn()
          .mockResolvedValue([
            { kind: "audioinput", deviceId: "mic-1", label: "Built-in Mic" },
          ]),
        getUserMedia,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });

    const { result } = renderHook(() => useRecording());

    let started = false;
    await act(async () => {
      started = await result.current.startRecording({
        meetingId: "m-101",
        title: "Sprint Sync",
        micEnabled: true,
        tabEnabled: false,
        onAudioChunk: vi.fn(),
      });
    });

    expect(started).toBe(true);
    expect(result.current.status).toBe("recording");
    expect(result.current.micActive).toBe(true);

    act(() => {
      result.current.pauseRecording();
    });
    expect(result.current.status).toBe("paused");

    act(() => {
      result.current.resumeRecording();
    });
    expect(result.current.status).toBe("recording");

    act(() => {
      result.current.stopRecording();
    });
    expect(result.current.status).toBe("idle");
    expect(result.current.micActive).toBe(false);
  });
});
