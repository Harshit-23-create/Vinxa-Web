import type {
  AssistantConversation,
  AssistantMessage,
  DashboardSummary,
  HighlightItem,
  IntegrationConnection,
  Meeting,
  MeetingDetail,
  MeetingNotes,
  PublicSharedMeeting,
  ShareConfig,
  TaskItem,
  TranscriptSegment,
  User,
  UserSettings,
} from "@/types";
import type { AssistantQueryResponse } from "./assistant.service";
import type { MeetingListParams, MeetingListResponse } from "./meeting.service";
import type { TaskListParams, TaskListResponse } from "./task.service";
import type { IntegrationsStatusResponse } from "./settings.service";

const DEMO_FLAG_KEY = "vinxa_demo_mode";
const DEMO_USER_KEY = "vinxa_demo_user";

export function isDemoMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(DEMO_FLAG_KEY) === "1";
  } catch {
    return false;
  }
}

export function enableDemoMode(custom?: { name?: string; email?: string }): User {
  const demoUser: User = {
    id: "demo-user-1",
    name: custom?.name?.trim() || "Alex Rivera (Demo)",
    email: custom?.email?.trim() || "demo@vinxa.ai",
    onboardingCompleted: true,
    micPermissionGranted: false,
    preferredLanguage: "en-US",
  };
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(DEMO_FLAG_KEY, "1");
      window.sessionStorage.setItem(DEMO_USER_KEY, JSON.stringify(demoUser));
    } catch {
      // Ignore storage errors
    }
  }
  state.user = demoUser;
  return demoUser;
}

export function disableDemoMode(): void {
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.removeItem(DEMO_FLAG_KEY);
      window.sessionStorage.removeItem(DEMO_USER_KEY);
    } catch {
      // Ignore
    }
  }
}

export function getDemoUser(): User {
  if (typeof window !== "undefined") {
    try {
      const raw = window.sessionStorage.getItem(DEMO_USER_KEY);
      if (raw) {
        return JSON.parse(raw) as User;
      }
    } catch {
      // Ignore
    }
  }
  return state.user;
}

const initialSegmentsMap: Record<string, TranscriptSegment[]> = {
  "demo-m1": [
    {
      id: "seg-1",
      speaker: "Alex Rivera",
      startTime: 8,
      endTime: 21,
      isFinal: true,
      text: "Welcome everyone. Today we need to finalize Q3 pricing tiers and confirm backend WebSocket rollout.",
    },
    {
      id: "seg-2",
      speaker: "Priya Nair",
      startTime: 24,
      endTime: 42,
      isFinal: true,
      highlighted: true,
      text: "We agreed on $24 per seat for the annual Pro plan, keeping a 20% discount versus monthly billing.",
    },
    {
      id: "seg-3",
      speaker: "Marcus Chen",
      startTime: 45,
      endTime: 66,
      isFinal: true,
      text: "I am taking ownership of the backend WebSocket gateway. Target deployment to staging is December 18.",
    },
    {
      id: "seg-4",
      speaker: "Alex Rivera",
      startTime: 70,
      endTime: 88,
      isFinal: true,
      text: "One open question remains: should enterprise customers get custom 365-day audio retention by default?",
    },
  ],
  "demo-m2": [
    {
      id: "seg-21",
      speaker: "Priya Nair",
      startTime: 12,
      endTime: 34,
      isFinal: true,
      text: "Customer onboarding calls showed browser tab audio sharing is essential for Google Meet users.",
    },
    {
      id: "seg-22",
      speaker: "Marcus Chen",
      startTime: 38,
      endTime: 59,
      isFinal: true,
      text: "Let's surface a clear prompt instructing users to check Share tab audio in Chrome.",
    },
  ],
};

const initialMeetings: MeetingDetail[] = [
  {
    id: "demo-m1",
    title: "Q3 Pricing & WebSocket Architecture Review",
    agenda: "Finalize Pro pricing, backend WebSocket milestones, and retention defaults.",
    status: "completed",
    durationSeconds: 1940,
    speakerCount: 3,
    hasTranscript: true,
    hasNotes: true,
    language: "en-US",
    sourceType: "mic+tab",
    summaryPreview:
      "Confirmed $24/seat annual Pro pricing and assigned backend WebSocket staging deployment to Marcus Chen by Dec 18.",
    recordedAt: "2026-12-03T10:30:00.000Z",
    createdAt: "2026-12-03T10:30:00.000Z",
    speakers: ["Alex Rivera", "Priya Nair", "Marcus Chen"],
    canRetryProcessing: false,
    notes: {
      summary:
        "The team aligned on launching the annual Pro tier at $24/seat (20% annual discount) and confirmed Marcus Chen will deploy the WebSocket transcription gateway to staging by December 18. Custom 365-day enterprise retention remains open for legal sign-off.",
      keyPoints: [
        "Annual Pro tier finalized at $24/seat/month",
        "WebSocket gateway staging milestone targeted for December 18",
        "Enterprise retention default requires follow-up with Legal",
      ],
      decisions: [
        {
          id: "dec-1",
          title: "Launch annual Pro plan at $24/seat",
          rationale: "Maintains a 20% discount compared to monthly billing.",
          confirmedBy: "Priya Nair",
          evidence: [
            {
              segmentId: "seg-2",
              speaker: "Priya Nair",
              startTime: 24,
              quote:
                "We agreed on $24 per seat for the annual Pro plan, keeping a 20% discount versus monthly billing.",
            },
          ],
        },
      ],
      actionItems: [
        {
          id: "task-1",
          meetingId: "demo-m1",
          meetingTitle: "Q3 Pricing & WebSocket Architecture Review",
          title: "Deploy backend WebSocket transcription gateway to staging",
          description: "Complete load testing and deploy WS gateway to staging cluster.",
          owner: "Marcus Chen",
          dueDate: "2026-12-18",
          priority: "high",
          status: "in_progress",
          canEdit: true,
          createdAt: "2026-12-03T11:00:00.000Z",
          evidence: [
            {
              segmentId: "seg-3",
              speaker: "Marcus Chen",
              startTime: 45,
              quote:
                "I am taking ownership of the backend WebSocket gateway. Target deployment to staging is December 18.",
            },
          ],
          jiraSync: { synced: false },
          azureDevOpsSync: { synced: false },
        },
        {
          id: "task-2",
          meetingId: "demo-m1",
          meetingTitle: "Q3 Pricing & WebSocket Architecture Review",
          title: "Confirm enterprise 365-day retention policy with Legal",
          owner: "Alex Rivera",
          dueDate: "2026-12-15",
          priority: "medium",
          status: "pending",
          canEdit: true,
          createdAt: "2026-12-03T11:00:00.000Z",
          evidence: [
            {
              segmentId: "seg-4",
              speaker: "Alex Rivera",
              startTime: 70,
              quote:
                "One open question remains: should enterprise customers get custom 365-day audio retention by default?",
            },
          ],
          jiraSync: { synced: false },
          azureDevOpsSync: { synced: false },
        },
      ],
      highlights: [
        {
          id: "hl-1",
          segmentId: "seg-2",
          timestampSeconds: 24,
          label: "Pricing Decision",
          note: "$24/seat annual Pro tier confirmed",
          speaker: "Priya Nair",
        },
      ],
      unresolvedQuestions: [
        {
          id: "uq-1",
          question:
            "Should enterprise customers get custom 365-day audio retention by default?",
          raisedBy: "Alex Rivera",
          evidence: [
            {
              segmentId: "seg-4",
              speaker: "Alex Rivera",
              startTime: 70,
              quote:
                "One open question remains: should enterprise customers get custom 365-day audio retention by default?",
            },
          ],
        },
      ],
      editable: true,
      status: "ready",
    },
  },
  {
    id: "demo-m2",
    title: "Customer Onboarding & Browser Audio UX Sync",
    agenda: "Review Google Meet tab audio capture guidance.",
    status: "completed",
    durationSeconds: 1120,
    speakerCount: 2,
    hasTranscript: true,
    hasNotes: true,
    language: "en-US",
    sourceType: "mic",
    summaryPreview:
      "Added explicit Chrome tab-audio sharing checklist inside Live Meeting Studio onboarding.",
    recordedAt: "2026-12-01T15:00:00.000Z",
    createdAt: "2026-12-01T15:00:00.000Z",
    speakers: ["Priya Nair", "Marcus Chen"],
    notes: {
      summary:
        "Reviewed feedback from onboarding sessions and prioritized clearer browser tab audio instructions for Chrome/Edge users.",
      keyPoints: ["Include Share tab audio reminder in onboarding modal"],
      decisions: [
        {
          id: "dec-2",
          title: "Show Share tab audio hint in Live Studio",
          confirmedBy: "Marcus Chen",
          evidence: [
            {
              segmentId: "seg-22",
              speaker: "Marcus Chen",
              startTime: 38,
              quote:
                "Let's surface a clear prompt instructing users to check Share tab audio in Chrome.",
            },
          ],
        },
      ],
      actionItems: [
        {
          id: "task-3",
          meetingId: "demo-m2",
          meetingTitle: "Customer Onboarding & Browser Audio UX Sync",
          title: "Add tab-audio prompt to studio onboarding guide",
          owner: "Priya Nair",
          dueDate: "2026-12-05",
          priority: "low",
          status: "completed",
          canEdit: true,
          createdAt: "2026-12-01T15:30:00.000Z",
          evidence: [],
          jiraSync: { synced: false },
          azureDevOpsSync: { synced: false },
        },
      ],
      highlights: [],
      unresolvedQuestions: [],
      editable: true,
      status: "ready",
    },
  },
];

const state = {
  user: {
    id: "demo-user-1",
    name: "Alex Rivera (Demo)",
    email: "demo@vinxa.ai",
    onboardingCompleted: true,
    micPermissionGranted: false,
    preferredLanguage: "en-US",
  } as User,
  meetings: initialMeetings,
  segments: initialSegmentsMap,
  shares: {
    "demo-m1": {
      token: "demo-share-token",
      shareUrl: "/shared/meeting/demo-share-token",
      expiresAt: null,
      allowEvidence: true,
      allowTranscript: true,
      createdAt: "2026-12-03T11:15:00.000Z",
    },
  } as Record<string, ShareConfig>,
  settings: {
    profile: { name: "Alex Rivera (Demo)", email: "demo@vinxa.ai" },
    audio: {
      preferredMicDeviceId: "",
      noiseSuppression: true,
      echoCancellation: true,
      autoGainControl: true,
    },
    language: { preferredTranscriptionLanguage: "en-US" },
    privacy: {
      retentionDays: 90,
      requireConsentPrompt: true,
      allowModelTraining: false,
    },
    notifications: {
      emailOnSummaryReady: true,
      emailOnTaskAssigned: true,
      inAppToasts: true,
    },
    accessibility: {
      reducedMotion: false,
      highContrastFocus: true,
    },
  } as UserSettings,
  integrations: {
    jira: { connected: false } as IntegrationConnection,
    azureDevOps: { connected: false } as IntegrationConnection,
  } as IntegrationsStatusResponse,
  conversations: [
    {
      id: "demo-conv-1",
      meetingId: "demo-m1",
      meetingTitle: "Q3 Pricing & WebSocket Architecture Review",
      title: "Pricing & Backend Timeline",
      updatedAt: "2026-12-03T11:20:00.000Z",
    },
  ] as AssistantConversation[],
  conversationMessages: {
    "demo-conv-1": [
      {
        id: "msg-1",
        role: "user",
        content: "What did we decide about pricing?",
        createdAt: "2026-12-03T11:19:00.000Z",
      },
      {
        id: "msg-2",
        role: "assistant",
        content:
          "The team agreed on $24 per seat for the annual Pro plan, keeping a 20% discount versus monthly billing.",
        citations: [
          {
            segmentId: "seg-2",
            meetingId: "demo-m1",
            speaker: "Priya Nair",
            timestampSeconds: 24,
            quote:
              "We agreed on $24 per seat for the annual Pro plan, keeping a 20% discount versus monthly billing.",
          },
        ],
        insufficientEvidence: false,
        createdAt: "2026-12-03T11:19:05.000Z",
      },
    ],
  } as Record<string, AssistantMessage[]>,
};

function allTasks(): TaskItem[] {
  return state.meetings.flatMap((m) => m.notes?.actionItems ?? []);
}

export const demoStore = {
  getDashboardSummary(): DashboardSummary {
    const tasks = allTasks();
    const pending = tasks.filter((t) => t.status !== "completed");
    const completed = tasks.filter((t) => t.status === "completed");
    const totalSeconds = state.meetings.reduce(
      (sum, m) => sum + (m.durationSeconds || 0),
      0
    );

    return {
      stats: {
        totalMeetings: state.meetings.length,
        totalRecordingSeconds: totalSeconds,
        pendingTasks: pending.length,
        completedTasks: completed.length,
      },
      recentMeetings: state.meetings,
      pendingTasksList: pending,
      recentSummaries: state.meetings
        .filter((m) => m.notes?.summary)
        .map((m) => ({
          meetingId: m.id,
          meetingTitle: m.title,
          recordedAt: m.recordedAt,
          summary: m.notes!.summary,
        })),
    };
  },

  listMeetings(params: MeetingListParams = {}): MeetingListResponse {
    const q = (params.search || "").trim().toLowerCase();
    const filtered = state.meetings.filter((m) => {
      const matchQ = !q || m.title.toLowerCase().includes(q);
      const matchStatus = !params.status || m.status === params.status;
      const recDate = m.recordedAt.slice(0, 10);
      const matchFrom = !params.dateFrom || recDate >= params.dateFrom;
      const matchTo = !params.dateTo || recDate <= params.dateTo;
      return matchQ && matchStatus && matchFrom && matchTo;
    });
    const page = params.page ?? 1;
    const limit = params.limit ?? 10;
    const start = (page - 1) * limit;
    return {
      items: filtered.slice(start, start + limit),
      pagination: {
        page,
        limit,
        total: filtered.length,
        totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
      },
    };
  },

  createMeeting(payload: {
    title: string;
    agenda?: string;
    language?: string;
    sourceType: "mic" | "tab" | "mic+tab";
  }): Meeting {
    const id = `demo-m-${Date.now()}`;
    const now = new Date().toISOString();
    const created: MeetingDetail = {
      id,
      title: payload.title,
      agenda: payload.agenda,
      status: "recording",
      durationSeconds: 0,
      speakerCount: 1,
      hasTranscript: false,
      hasNotes: false,
      language: payload.language || "en-US",
      sourceType: payload.sourceType,
      recordedAt: now,
      createdAt: now,
      speakers: ["You"],
      notes: {
        summary: "Demo recording created locally.",
        keyPoints: [],
        decisions: [],
        actionItems: [],
        highlights: [],
        unresolvedQuestions: [],
        editable: true,
        status: "ready",
      },
    };
    state.meetings = [created, ...state.meetings];
    state.segments[id] = [];
    return created;
  },

  getMeeting(meetingId: string): MeetingDetail | undefined {
    return state.meetings.find((m) => m.id === meetingId);
  },

  renameMeeting(meetingId: string, title: string): Meeting {
    const found = state.meetings.find((m) => m.id === meetingId);
    if (!found) throw new Error("Meeting not found");
    found.title = title;
    return found;
  },

  deleteMeeting(meetingId: string): void {
    state.meetings = state.meetings.filter((m) => m.id !== meetingId);
  },

  stopMeeting(meetingId: string, durationSeconds: number): Meeting {
    const found = state.meetings.find((m) => m.id === meetingId);
    if (!found) throw new Error("Meeting not found");
    found.durationSeconds = durationSeconds;
    found.status = "completed";
    return found;
  },

  retryProcessing(meetingId: string): MeetingDetail {
    const found = state.meetings.find((m) => m.id === meetingId);
    if (!found) throw new Error("Meeting not found");
    found.status = "completed";
    found.errorMessage = null;
    if (found.notes) {
      found.notes.status = "ready";
      found.notes.errorMessage = null;
    }
    return found;
  },

  getTranscript(meetingId: string): {
    segments: TranscriptSegment[];
    speakers: string[];
  } {
    const segments = state.segments[meetingId] ?? [];
    const speakers = Array.from(new Set(segments.map((s) => s.speaker)));
    return { segments, speakers };
  },

  addHighlight(
    meetingId: string,
    payload: { segmentId?: string; timestampSeconds: number; label: string; note?: string }
  ): HighlightItem {
    const hl: HighlightItem = {
      id: `hl-${Date.now()}`,
      segmentId: payload.segmentId,
      timestampSeconds: payload.timestampSeconds,
      label: payload.label,
      note: payload.note,
    };
    const m = state.meetings.find((item) => item.id === meetingId);
    if (m?.notes) {
      m.notes.highlights = [...m.notes.highlights, hl];
    }
    return hl;
  },

  updateNotes(
    meetingId: string,
    payload: Partial<Pick<MeetingNotes, "summary" | "keyPoints">>
  ): MeetingNotes {
    const m = state.meetings.find((item) => item.id === meetingId);
    if (!m?.notes) throw new Error("Notes not found");
    m.notes = { ...m.notes, ...payload };
    return m.notes;
  },

  listTasks(params: TaskListParams = {}): TaskListResponse {
    const q = (params.search || "").trim().toLowerCase();
    const tasks = allTasks().filter((t) => {
      const matchQ =
        !q ||
        t.title.toLowerCase().includes(q) ||
        (t.owner || "").toLowerCase().includes(q);
      const matchStatus =
        !params.status || params.status === "all" || t.status === params.status;
      const matchPriority =
        !params.priority ||
        params.priority === "all" ||
        t.priority === params.priority;
      return matchQ && matchStatus && matchPriority;
    });
    return {
      tasks,
      capabilities: {
        canEdit: true,
        canAssign: true,
        canSyncJira: state.integrations.jira.connected,
        canSyncAzureDevOps: state.integrations.azureDevOps.connected,
      },
    };
  },

  updateTask(
    taskId: string,
    payload: Partial<
      Pick<TaskItem, "title" | "description" | "owner" | "dueDate" | "priority" | "status">
    >
  ): TaskItem {
    for (const m of state.meetings) {
      const items = m.notes?.actionItems;
      if (!items) continue;
      const idx = items.findIndex((t) => t.id === taskId);
      if (idx >= 0) {
        items[idx] = { ...items[idx], ...payload };
        return items[idx];
      }
    }
    throw new Error("Task not found");
  },

  listConversations(meetingId?: string): AssistantConversation[] {
    if (!meetingId) return state.conversations;
    return state.conversations.filter((c) => c.meetingId === meetingId);
  },

  getConversationMessages(conversationId: string): {
    conversation: AssistantConversation;
    messages: AssistantMessage[];
  } {
    const conv = state.conversations.find((c) => c.id === conversationId);
    if (!conv) throw new Error("Conversation not found");
    return {
      conversation: conv,
      messages: state.conversationMessages[conversationId] ?? [],
    };
  },

  queryAssistant(
    meetingId: string,
    question: string,
    conversationId?: string
  ): AssistantQueryResponse {
    const meeting = state.meetings.find((m) => m.id === meetingId);
    const segs = state.segments[meetingId] ?? [];
    const lowerQ = question.toLowerCase().trim();
    const isGreeting =
      /^(hi+|hey+|hello+|helo+|yo+|hola|good\s+(morning|afternoon|evening)|thanks?!*|thank\s+you!*|help\??|what can you (do|answer)\??)[!.?\s]*$/i.test(
        lowerQ
      );

    const stopWords = new Set([
      "what",
      "when",
      "where",
      "which",
      "whom",
      "whose",
      "were",
      "with",
      "from",
      "that",
      "this",
      "there",
      "their",
      "about",
      "decide",
      "decided",
      "decision",
      "decisions",
      "discussed",
      "discuss",
      "meeting",
      "last",
      "have",
      "been",
      "will",
      "would",
      "could",
      "should",
      "into",
      "your",
    ]);
    const topicTokens = lowerQ
      .split(/\W+/)
      .filter((w) => w.length > 3 && !stopWords.has(w));

    let answer = "";
    let citations: AssistantQueryResponse["citations"] = [];
    let isConversationalReply = false;

    if (isGreeting) {
      isConversationalReply = true;
      answer = `Hi! I'm your Vinxa Meeting Assistant for "${
        meeting?.title || "this meeting"
      }". Ask me about confirmed decisions, pricing, action item owners, deadlines, unresolved questions, or ask me to summarize the meeting.`;
    } else if (
      (lowerQ.includes("summarize") || lowerQ.includes("summary")) &&
      meeting?.notes?.summary
    ) {
      answer = meeting.notes.summary;
      citations = segs.slice(0, 2).map((m) => ({
        segmentId: m.id,
        meetingId,
        speaker: m.speaker,
        timestampSeconds: m.startTime,
        quote: m.text,
      }));
    } else if (
      (lowerQ.includes("deadline") ||
        lowerQ.includes("due") ||
        lowerQ.includes("date")) &&
      meeting?.notes?.actionItems?.length
    ) {
      answer = meeting.notes.actionItems
        .map(
          (t) =>
            `• ${t.title} — Owner: ${t.owner || "Unassigned"}, Due: ${
              t.dueDate || "TBD"
            }`
        )
        .join("\n");
      citations = meeting.notes.actionItems
        .flatMap((t) => t.evidence)
        .map((ev) => ({
          segmentId: ev.segmentId,
          meetingId,
          speaker: ev.speaker,
          timestampSeconds: ev.startTime,
          quote: ev.quote,
        }));
    } else if (
      (lowerQ.includes("unresolved") ||
        lowerQ.includes("open") ||
        lowerQ.includes("issue") ||
        lowerQ.includes("question")) &&
      meeting?.notes?.unresolvedQuestions?.length
    ) {
      answer = meeting.notes.unresolvedQuestions
        .map((u) => `• ${u.question}`)
        .join("\n");
      citations = meeting.notes.unresolvedQuestions
        .flatMap((u) => u.evidence)
        .map((ev) => ({
          segmentId: ev.segmentId,
          meetingId,
          speaker: ev.speaker,
          timestampSeconds: ev.startTime,
          quote: ev.quote,
        }));
    } else if (
      (lowerQ.includes("pricing") ||
        lowerQ.includes("price") ||
        lowerQ.includes("plan") ||
        (topicTokens.length === 0 &&
          (lowerQ.includes("decide") || lowerQ.includes("decision")))) &&
      meeting?.notes?.decisions?.length
    ) {
      answer = meeting.notes.decisions
        .map(
          (d) =>
            `• ${d.title}${d.rationale ? ` — ${d.rationale}` : ""}${
              d.confirmedBy ? ` (Confirmed by ${d.confirmedBy})` : ""
            }`
        )
        .join("\n");
      citations = meeting.notes.decisions
        .flatMap((d) => d.evidence)
        .map((ev) => ({
          segmentId: ev.segmentId,
          meetingId,
          speaker: ev.speaker,
          timestampSeconds: ev.startTime,
          quote: ev.quote,
        }));
    } else if (topicTokens.length > 0) {
      const matching = segs.filter((s) =>
        topicTokens.some((tok) => s.text.toLowerCase().includes(tok))
      );
      if (matching.length > 0) {
        answer = matching.map((m) => `${m.speaker}: ${m.text}`).join("\n");
        citations = matching.map((m) => ({
          segmentId: m.id,
          meetingId,
          speaker: m.speaker,
          timestampSeconds: m.startTime,
          quote: m.text,
        }));
      }
    }

    const insufficientEvidence = !answer && !isConversationalReply;
    if (!answer) {
      answer =
        "Insufficient supporting evidence was found in this meeting's transcript to answer that question.";
    }

    const activeConvId = conversationId || `demo-conv-${Date.now()}`;
    if (!state.conversations.some((c) => c.id === activeConvId)) {
      state.conversations = [
        {
          id: activeConvId,
          meetingId,
          meetingTitle: meeting?.title,
          title: question.slice(0, 48),
          updatedAt: new Date().toISOString(),
        },
        ...state.conversations,
      ];
      state.conversationMessages[activeConvId] = [];
    }
    state.conversationMessages[activeConvId] = [
      ...(state.conversationMessages[activeConvId] ?? []),
      {
        id: `u-${Date.now()}`,
        role: "user",
        content: question,
        createdAt: new Date().toISOString(),
      },
      {
        id: `a-${Date.now() + 1}`,
        role: "assistant",
        content: answer,
        citations,
        insufficientEvidence,
        createdAt: new Date().toISOString(),
      },
    ];

    return {
      conversationId: activeConvId,
      answer,
      citations,
      insufficientEvidence,
    };
  },

  getShareConfig(meetingId: string): ShareConfig | null {
    return state.shares[meetingId] ?? null;
  },

  createOrUpdateShare(
    meetingId: string,
    payload: { expiresAt: string | null; allowEvidence: boolean; allowTranscript: boolean }
  ): ShareConfig {
    const token = state.shares[meetingId]?.token || `demo-${meetingId}-share`;
    const cfg: ShareConfig = {
      token,
      shareUrl: `/shared/meeting/${token}`,
      expiresAt: payload.expiresAt,
      allowEvidence: payload.allowEvidence,
      allowTranscript: payload.allowTranscript,
      createdAt: new Date().toISOString(),
    };
    state.shares[meetingId] = cfg;
    return cfg;
  },

  revokeShare(meetingId: string): void {
    delete state.shares[meetingId];
  },

  getPublicSharedMeeting(shareToken: string): PublicSharedMeeting | null {
    const entry = Object.entries(state.shares).find(
      ([, cfg]) => cfg.token === shareToken
    );
    if (!entry) return null;
    const [meetingId, cfg] = entry;
    const meeting = state.meetings.find((m) => m.id === meetingId);
    if (!meeting?.notes) return null;
    return {
      title: meeting.title,
      recordedAt: meeting.recordedAt,
      durationSeconds: meeting.durationSeconds,
      speakerCount: meeting.speakerCount,
      notes: {
        summary: meeting.notes.summary,
        keyPoints: meeting.notes.keyPoints,
        decisions: meeting.notes.decisions,
        actionItems: meeting.notes.actionItems,
        highlights: meeting.notes.highlights,
        unresolvedQuestions: meeting.notes.unresolvedQuestions,
      },
      allowEvidence: cfg.allowEvidence,
      allowTranscript: cfg.allowTranscript,
      segments: cfg.allowTranscript ? state.segments[meetingId] ?? [] : undefined,
      expiresAt: cfg.expiresAt,
    };
  },

  getSettings(): UserSettings {
    return state.settings;
  },

  updateSettings(patch: Partial<UserSettings>): UserSettings {
    state.settings = { ...state.settings, ...patch };
    return state.settings;
  },

  getIntegrations(): IntegrationsStatusResponse {
    return state.integrations;
  },

  connectJira(payload: { baseUrl: string; projectKey: string }): IntegrationConnection {
    state.integrations.jira = {
      connected: true,
      workspaceUrl: payload.baseUrl,
      projectKey: payload.projectKey,
      lastCheckedAt: new Date().toISOString(),
    };
    return state.integrations.jira;
  },

  disconnectJira(): IntegrationConnection {
    state.integrations.jira = { connected: false };
    return state.integrations.jira;
  },

  connectAzureDevOps(payload: {
    organization: string;
    project: string;
  }): IntegrationConnection {
    state.integrations.azureDevOps = {
      connected: true,
      accountName: payload.organization,
      projectKey: payload.project,
      lastCheckedAt: new Date().toISOString(),
    };
    return state.integrations.azureDevOps;
  },

  disconnectAzureDevOps(): IntegrationConnection {
    state.integrations.azureDevOps = { connected: false };
    return state.integrations.azureDevOps;
  },
};
