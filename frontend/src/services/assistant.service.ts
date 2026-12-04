import { API_BASE_URL } from "@/constants/config";
import type {
  AssistantCitation,
  AssistantConversation,
  AssistantMessage,
} from "@/types";
import { apiClient, getAccessToken } from "./api";
import { demoStore, isDemoMode } from "./demo.store";

export interface AssistantQueryResponse {
  conversationId: string;
  answer: string;
  citations: AssistantCitation[];
  insufficientEvidence: boolean;
}

export interface StreamCallbacks {
  onDelta: (chunk: string) => void;
  onCitations?: (citations: AssistantCitation[], conversationId?: string) => void;
  onDone?: (payload: { conversationId?: string; insufficientEvidence?: boolean }) => void;
}

export const assistantService = {
  async listConversations(meetingId?: string): Promise<AssistantConversation[]> {
    if (isDemoMode()) return demoStore.listConversations(meetingId);
    const res = await apiClient.get<{ conversations: AssistantConversation[] }>(
      "/assistant/conversations",
      { params: meetingId ? { meetingId } : undefined }
    );
    return res.data.conversations ?? [];
  },

  async getConversationMessages(conversationId: string): Promise<{
    conversation: AssistantConversation;
    messages: AssistantMessage[];
  }> {
    if (isDemoMode()) return demoStore.getConversationMessages(conversationId);
    const res = await apiClient.get<{
      conversation: AssistantConversation;
      messages: AssistantMessage[];
    }>(`/assistant/conversations/${encodeURIComponent(conversationId)}`);
    return res.data;
  },

  async query(payload: {
    meetingId: string;
    question: string;
    conversationId?: string;
  }): Promise<AssistantQueryResponse> {
    if (isDemoMode()) {
      return demoStore.queryAssistant(
        payload.meetingId,
        payload.question,
        payload.conversationId
      );
    }
    const res = await apiClient.post<AssistantQueryResponse>(
      "/assistant/query",
      payload
    );
    return res.data;
  },

  async streamQuery(
    payload: { meetingId: string; question: string; conversationId?: string },
    callbacks: StreamCallbacks,
    signal?: AbortSignal
  ): Promise<boolean> {
    if (isDemoMode()) {
      return false;
    }
    const token = getAccessToken();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(`${API_BASE_URL}/assistant/query/stream`, {
      method: "POST",
      credentials: "include",
      headers,
      body: JSON.stringify(payload),
      signal,
    });

    if (response.status === 404 || response.status === 405 || response.status === 501) {
      return false; // Caller falls back to REST /assistant/query
    }

    if (!response.ok || !response.body) {
      throw new Error(`Streaming failed with status ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const events = buffer.split("\n\n");
      buffer = events.pop() ?? "";

      for (const evt of events) {
        const dataLine = evt
          .split("\n")
          .find((l) => l.startsWith("data:"));
        if (!dataLine) continue;
        const jsonStr = dataLine.replace(/^data:\s*/, "").trim();
        if (!jsonStr || jsonStr === "[DONE]") continue;
        try {
          const parsed = JSON.parse(jsonStr) as {
            type: "delta" | "citations" | "done" | "error";
            content?: string;
            citations?: AssistantCitation[];
            conversationId?: string;
            insufficientEvidence?: boolean;
            message?: string;
          };
          if (parsed.type === "delta" && parsed.content) {
            callbacks.onDelta(parsed.content);
          } else if (parsed.type === "citations" && parsed.citations) {
            callbacks.onCitations?.(parsed.citations, parsed.conversationId);
          } else if (parsed.type === "done") {
            callbacks.onDone?.({
              conversationId: parsed.conversationId,
              insufficientEvidence: parsed.insufficientEvidence,
            });
          } else if (parsed.type === "error") {
            throw new Error(parsed.message || "Assistant streaming error");
          }
        } catch (err) {
          if (err instanceof Error && err.message !== "Unexpected end of JSON input") {
            throw err;
          }
        }
      }
    }

    return true;
  },
};
