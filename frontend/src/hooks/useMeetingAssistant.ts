"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AssistantCitation,
  AssistantConversation,
  AssistantMessage,
} from "@/types";
import { ApiError } from "@/services/api";
import { assistantService } from "@/services/assistant.service";
import { useCapabilities } from "@/contexts/CapabilityContext";

export function useMeetingAssistant(selectedMeetingId: string) {
  const [conversations, setConversations] = useState<AssistantConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<
    string | undefined
  >(undefined);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);
  const [querying, setQuerying] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [historySupported, setHistorySupported] = useState<boolean>(true);
  const abortRef = useRef<AbortController | null>(null);
  const { reportEndpointError } = useCapabilities();

  const loadConversations = useCallback(async () => {
    if (!selectedMeetingId) {
      setConversations([]);
      return;
    }
    setLoadingHistory(true);
    try {
      const list = await assistantService.listConversations(selectedMeetingId);
      setConversations(list);
      setHistorySupported(true);
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.isEndpointUnavailable) {
        setHistorySupported(false);
      } else {
        reportEndpointError("assistant", apiErr, "/assistant/conversations");
      }
      setConversations([]);
    } finally {
      setLoadingHistory(false);
    }
  }, [reportEndpointError, selectedMeetingId]);

  useEffect(() => {
    setActiveConversationId(undefined);
    setMessages([]);
    setError(null);
    void loadConversations();
  }, [loadConversations]);

  const selectConversation = useCallback(async (conversationId: string) => {
    setLoadingHistory(true);
    setError(null);
    try {
      const res = await assistantService.getConversationMessages(conversationId);
      setActiveConversationId(conversationId);
      setMessages(res.messages ?? []);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || "Unable to load conversation.");
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  const startNewConversation = useCallback(() => {
    setActiveConversationId(undefined);
    setMessages([]);
    setError(null);
  }, []);

  const askQuestion = useCallback(
    async (question: string) => {
      const trimmed = question.trim();
      if (!trimmed || !selectedMeetingId) return;

      setError(null);
      setQuerying(true);

      const userMsg: AssistantMessage = {
        id: `user-${Date.now()}`,
        role: "user",
        content: trimmed,
        createdAt: new Date().toISOString(),
      };
      const assistantPlaceholderId = `assistant-${Date.now()}`;
      const assistantPlaceholder: AssistantMessage = {
        id: assistantPlaceholderId,
        role: "assistant",
        content: "",
        citations: [],
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        let streamedContent = "";
        let streamedCitations: AssistantCitation[] = [];
        let resolvedConversationId = activeConversationId;

        const usedStream = await assistantService.streamQuery(
          {
            meetingId: selectedMeetingId,
            question: trimmed,
            conversationId: activeConversationId,
          },
          {
            onDelta: (chunk) => {
              streamedContent += chunk;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantPlaceholderId
                    ? { ...m, content: streamedContent }
                    : m
                )
              );
            },
            onCitations: (citations, convId) => {
              streamedCitations = citations;
              if (convId) resolvedConversationId = convId;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantPlaceholderId ? { ...m, citations } : m
                )
              );
            },
            onDone: ({ conversationId, insufficientEvidence }) => {
              if (conversationId) resolvedConversationId = conversationId;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantPlaceholderId
                    ? {
                        ...m,
                        content:
                          streamedContent ||
                          "Insufficient supporting evidence found in the meeting transcript.",
                        citations: streamedCitations,
                        insufficientEvidence: Boolean(insufficientEvidence),
                      }
                    : m
                )
              );
            },
          },
          controller.signal
        );

        if (!usedStream) {
          const res = await assistantService.query({
            meetingId: selectedMeetingId,
            question: trimmed,
            conversationId: activeConversationId,
          });
          resolvedConversationId = res.conversationId;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantPlaceholderId
                ? {
                    ...m,
                    content: res.answer,
                    citations: res.citations ?? [],
                    insufficientEvidence: res.insufficientEvidence,
                  }
                : m
            )
          );
        }

        if (resolvedConversationId) {
          setActiveConversationId(resolvedConversationId);
          if (historySupported) {
            void loadConversations();
          }
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          setMessages((prev) =>
            prev.filter((m) => m.id !== assistantPlaceholderId)
          );
        } else {
          const apiErr = err as ApiError;
          reportEndpointError("assistant", apiErr, "/assistant/query");
          setError(apiErr.message || "Failed to query meeting assistant.");
          setMessages((prev) =>
            prev.filter((m) => m.id !== assistantPlaceholderId)
          );
        }
      } finally {
        setQuerying(false);
        abortRef.current = null;
      }
    },
    [
      activeConversationId,
      historySupported,
      loadConversations,
      reportEndpointError,
      selectedMeetingId,
    ]
  );

  const cancelQuery = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  return {
    conversations,
    activeConversationId,
    messages,
    loadingHistory,
    querying,
    error,
    historySupported,
    selectConversation,
    startNewConversation,
    askQuestion,
    cancelQuery,
  };
}
