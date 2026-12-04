import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, renderHook, act } from "@testing-library/react";
import { useTranscript } from "@/hooks/useTranscript";
import { LiveTranscriptPanel } from "@/components/studio/LiveTranscriptPanel";

describe("useTranscript & LiveTranscriptPanel", () => {
  it("merges interim and final segments and prevents duplicates", () => {
    const { result } = renderHook(() => useTranscript());

    act(() => {
      result.current.applyInterim({
        id: "seg-1",
        tempId: "tmp-1",
        speaker: "Alice",
        text: "Let's review the...",
        startTime: 4,
      });
    });
    expect(result.current.interimSegment?.text).toBe("Let's review the...");

    act(() => {
      result.current.applyFinal({
        id: "seg-1",
        tempId: "tmp-1",
        speaker: "Alice",
        text: "Let's review the Q3 pricing rollout.",
        startTime: 4,
        endTime: 8,
      });
      // Duplicate replay of same final segment id should not add a second item
      result.current.applyFinal({
        id: "seg-1",
        tempId: "tmp-1",
        speaker: "Alice",
        text: "Let's review the Q3 pricing rollout.",
        startTime: 4,
        endTime: 8,
      });
    });

    expect(result.current.interimSegment).toBeNull();
    expect(result.current.segments).toHaveLength(1);
    expect(result.current.speakers).toEqual(["Alice"]);
  });

  it("filters transcript by speaker and search query", () => {
    const { result } = renderHook(() =>
      useTranscript([
        {
          id: "s1",
          speaker: "Alice",
          text: "Backend WebSocket gateway is ready.",
          startTime: 10,
          isFinal: true,
        },
        {
          id: "s2",
          speaker: "Bob",
          text: "Frontend studio integration passes tests.",
          startTime: 22,
          isFinal: true,
        },
      ])
    );

    act(() => {
      result.current.setSpeakerFilter("Bob");
    });
    expect(result.current.filteredSegments).toHaveLength(1);
    expect(result.current.filteredSegments[0].id).toBe("s2");

    act(() => {
      result.current.setSpeakerFilter("all");
      result.current.setSearchQuery("websocket");
    });
    expect(result.current.filteredSegments).toHaveLength(1);
    expect(result.current.filteredSegments[0].id).toBe("s1");
  });

  it("renders reconnection state and live highlight button in LiveTranscriptPanel", () => {
    const onHighlightNow = vi.fn();
    render(
      <LiveTranscriptPanel
        segments={[
          {
            id: "s1",
            speaker: "Speaker 1",
            text: "Confirming Friday deployment window.",
            startTime: 15,
            isFinal: true,
          },
        ]}
        interimSegment={null}
        highlights={[]}
        wsState="reconnecting"
        reconnectAttempt={2}
        wsError="Temporary socket interruption"
        recordingActive={true}
        highlightsSupported={true}
        autoScroll={true}
        onToggleAutoScroll={vi.fn()}
        onHighlightNow={onHighlightNow}
        onHighlightSegment={vi.fn()}
      />
    );

    expect(screen.getByText(/Reconnecting \(attempt 2\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Confirming Friday deployment window/i)).toBeInTheDocument();
    screen.getByRole("button", { name: /highlight moment/i }).click();
    expect(onHighlightNow).toHaveBeenCalledTimes(1);
  });
});
