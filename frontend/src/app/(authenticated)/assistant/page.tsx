"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Sparkles,
  Send,
  Plus,
  MessageSquare,
  AlertTriangle,
  Quote,
  Square,
} from "lucide-react";
import { ASSISTANT_SUGGESTED_QUESTIONS } from "@/constants/config";
import { useMeetings } from "@/hooks/useMeetings";
import { useMeetingAssistant } from "@/hooks/useMeetingAssistant";
import { formatTimestamp } from "@/utils/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { CapabilityBanner } from "@/components/ui/capability-banner";

function AssistantContent() {
  const searchParams = useSearchParams();
  const initialMeetingId = searchParams.get("meetingId") || "";

  const { meetings, loading: meetingsLoading } = useMeetings({
    page: 1,
    limit: 50,
  });
  const [selectedMeetingId, setSelectedMeetingId] = useState(initialMeetingId);
  const [questionInput, setQuestionInput] = useState("");

  useEffect(() => {
    if (!selectedMeetingId && meetings.length > 0) {
      setSelectedMeetingId(meetings[0].id);
    }
  }, [meetings, selectedMeetingId]);

  const assistant = useMeetingAssistant(selectedMeetingId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionInput.trim() || !selectedMeetingId || assistant.querying) return;
    const q = questionInput;
    setQuestionInput("");
    await assistant.askQuestion(q);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Meeting AI Assistant
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Ask transcript-grounded questions with clickable timestamp
            citations.
          </p>
        </div>

        <div className="w-full sm:w-80">
          {meetingsLoading ? (
            <Skeleton className="h-10 w-full" />
          ) : (
            <Select
              aria-label="Select meeting context"
              value={selectedMeetingId}
              disabled={meetings.length === 0}
              onChange={(e) => setSelectedMeetingId(e.target.value)}
              options={
                meetings.length > 0
                  ? meetings.map((m) => ({ value: m.id, label: m.title }))
                  : [{ value: "", label: "No meetings available" }]
              }
            />
          )}
        </div>
      </div>

      <CapabilityBanner capability="assistant" featureLabel="Meeting AI Assistant" />

      <div className="grid gap-5 lg:grid-cols-12 min-h-[580px]">
        {/* Conversation Sidebar */}
        <Card className="lg:col-span-4 xl:col-span-3 flex flex-col p-4 space-y-4">
          <Button
            type="button"
            variant="outline"
            onClick={assistant.startNewConversation}
            className="w-full gap-2"
          >
            <Plus className="h-4 w-4" />
            New Conversation
          </Button>

          <div className="flex-1 space-y-2 overflow-y-auto">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-1">
              Conversations
            </p>
            {!assistant.historySupported ? (
              <p className="text-xs text-muted-foreground px-1">
                Conversation history persistence is unavailable on the current
                backend.
              </p>
            ) : assistant.loadingHistory ? (
              <div className="space-y-2">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : assistant.conversations.length === 0 ? (
              <p className="text-xs text-muted-foreground px-1">
                No saved conversations for this meeting yet.
              </p>
            ) : (
              assistant.conversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => void assistant.selectConversation(conv.id)}
                  className={`w-full flex items-center gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                    assistant.activeConversationId === conv.id
                      ? "bg-primary/15 text-primary font-medium"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{conv.title}</span>
                </button>
              ))
            )}
          </div>
        </Card>

        {/* Chat Window */}
        <Card className="lg:col-span-8 xl:col-span-9 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {!selectedMeetingId ? (
              <EmptyState
                icon={Sparkles}
                title="Select or record a meeting first"
                description="Choose a recorded meeting from the selector above to ask grounded questions about its transcript."
                action={
                  <Button asChild size="sm">
                    <Link href="/meetings/new">Record a Meeting</Link>
                  </Button>
                }
              />
            ) : assistant.messages.length === 0 ? (
              <div className="flex h-full min-h-[360px] flex-col items-center justify-center text-center space-y-5 px-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                  <Sparkles className="h-6 w-6" />
                </div>
                <div className="max-w-md space-y-1.5">
                  <h2 className="text-base font-semibold">
                    Ask anything about this meeting
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Answers are grounded strictly in the meeting transcript and
                    cite exact timestamps. When evidence is missing, Vinxa tells
                    you explicitly.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2 max-w-xl">
                  {ASSISTANT_SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void assistant.askQuestion(q)}
                      className="rounded-full border border-border bg-muted/40 px-3.5 py-1.5 text-xs text-foreground hover:border-primary/50 hover:bg-primary/10 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              assistant.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${
                    msg.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm space-y-2.5 ${
                      msg.role === "user"
                        ? "vinxa-brand-gradient text-white"
                        : "border border-border bg-muted/40 text-foreground"
                    }`}
                  >
                    {msg.insufficientEvidence ? (
                      <div className="flex items-center gap-1.5 text-xs font-medium text-amber-400">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        Insufficient transcript evidence
                      </div>
                    ) : null}

                    <p className="whitespace-pre-line leading-relaxed">
                      {msg.content || (assistant.querying ? "Thinking..." : "")}
                    </p>

                    {msg.citations && msg.citations.length > 0 ? (
                      <div className="pt-2 border-t border-border/60 space-y-1.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Transcript Citations
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.citations.map((c, idx) => (
                            <Link
                              key={`${msg.id}-cite-${idx}`}
                              href={`/meetings/${encodeURIComponent(
                                c.meetingId || selectedMeetingId
                              )}?segment=${encodeURIComponent(c.segmentId)}`}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs text-primary hover:bg-primary/20 transition-colors"
                            >
                              <Quote className="h-3 w-3 shrink-0" />
                              <span className="font-mono font-semibold">
                                {formatTimestamp(c.timestampSeconds)}
                              </span>
                              <span>{c.speaker}</span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>

          {assistant.error ? (
            <div
              role="alert"
              className="mx-5 mb-3 flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-400"
            >
              <span>{assistant.error}</span>
              <Badge variant="outline">Check backend RAG endpoint</Badge>
            </div>
          ) : null}

          <form
            onSubmit={handleSubmit}
            className="border-t border-border p-4 flex items-center gap-2.5 bg-card/60"
          >
            <Input
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              disabled={!selectedMeetingId || assistant.querying}
              placeholder={
                selectedMeetingId
                  ? "Ask a question grounded in this meeting's transcript..."
                  : "Select a meeting above first..."
              }
              aria-label="Ask meeting assistant"
            />
            {assistant.querying ? (
              <Button
                type="button"
                variant="destructive"
                size="icon"
                onClick={assistant.cancelQuery}
                aria-label="Cancel response"
              >
                <Square className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="submit"
                size="icon"
                disabled={!selectedMeetingId || !questionInput.trim()}
                aria-label="Send question"
              >
                <Send className="h-4 w-4" />
              </Button>
            )}
          </form>
        </Card>
      </div>
    </div>
  );
}

export default function AssistantPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[580px] rounded-2xl" />}>
      <AssistantContent />
    </Suspense>
  );
}
