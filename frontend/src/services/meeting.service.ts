import type {
  DashboardSummary,
  Meeting,
  MeetingDetail,
  MeetingNotes,
  MeetingStatus,
  PaginationMeta,
  TaskItem,
} from "@/types";
import { apiClient } from "./api";
import { demoStore, isDemoMode } from "./demo.store";

export interface MeetingListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface MeetingListResponse {
  items: Meeting[];
  pagination: PaginationMeta;
}

export interface CreateMeetingPayload {
  title: string;
  agenda?: string;
  language?: string;
  sourceType: "mic" | "tab" | "mic+tab";
  consentConfirmed: boolean;
}

interface BackendMeeting {
  id: string;
  title: string;
  agenda?: string | null;
  language?: string;
  recordingMode?: "mic" | "tab" | "combined";
  sourceType?: "mic" | "tab" | "mic+tab";
  status: string;
  durationMs?: number;
  durationSeconds?: number;
  activeDurationMs?: number;
  speakerCount?: number;
  hasTranscript?: boolean;
  hasNotes?: boolean;
  failureReason?: string | null;
  errorMessage?: string | null;
  startedAt?: string | null;
  recordedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

function normalizeStatus(raw: string): MeetingStatus {
  if (raw === "recording" || raw === "paused") return "recording";
  if (raw === "processing" || raw === "finalizing") return "processing";
  if (raw === "completed") return "completed";
  if (raw === "partial" || raw === "interrupted") return "partial";
  return "failed";
}

function mapBackendMeeting(m: BackendMeeting): Meeting {
  const durationSeconds =
    typeof m.durationSeconds === "number"
      ? m.durationSeconds
      : Math.round((m.durationMs ?? m.activeDurationMs ?? 0) / 1000);
  const sourceType =
    m.sourceType ??
    (m.recordingMode === "combined"
      ? "mic+tab"
      : m.recordingMode === "tab"
      ? "tab"
      : "mic");

  return {
    id: m.id,
    title: m.title,
    agenda: m.agenda ?? null,
    status: normalizeStatus(m.status),
    durationSeconds,
    speakerCount: m.speakerCount ?? 0,
    hasTranscript: Boolean(m.hasTranscript),
    hasNotes: Boolean(m.hasNotes),
    language: m.language,
    sourceType,
    errorMessage: m.errorMessage ?? m.failureReason ?? null,
    recordedAt: m.recordedAt || m.startedAt || m.createdAt,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  };
}

interface BackendActionItem {
  id: string;
  meetingId: string;
  meetingTitle?: string;
  title?: string;
  text?: string;
  description?: string | null;
  owner?: string | null;
  deadline?: string | null;
  dueDate?: string | null;
  priority?: TaskItem["priority"];
  status?: TaskItem["status"];
  evidence?: Array<{
    segmentId: string;
    speaker?: string;
    startTime?: number;
    startMs?: number;
    endTime?: number;
    endMs?: number;
    quote?: string;
    excerpt?: string;
  }>;
  createdAt: string;
  updatedAt?: string;
}

export function mapBackendActionItem(item: BackendActionItem): TaskItem {
  return {
    id: item.id,
    meetingId: item.meetingId,
    meetingTitle: item.meetingTitle,
    title: item.title ?? item.text ?? "",
    description: item.description ?? null,
    owner: item.owner ?? null,
    dueDate: item.dueDate
      ? String(item.dueDate).slice(0, 10)
      : item.deadline ?? null,
    priority: item.priority ?? "medium",
    status: item.status ?? "pending",
    canEdit: true,
    evidence: (item.evidence ?? []).map((ev) => ({
      segmentId: ev.segmentId,
      speaker: ev.speaker || "Speaker",
      startTime:
        typeof ev.startTime === "number"
          ? ev.startTime
          : Math.round((ev.startMs ?? 0) / 1000),
      endTime:
        typeof ev.endTime === "number"
          ? ev.endTime
          : ev.endMs
          ? Math.round(ev.endMs / 1000)
          : undefined,
      quote: ev.quote ?? ev.excerpt ?? "",
    })),
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

export const meetingService = {
  async getDashboardSummary(): Promise<DashboardSummary> {
    if (isDemoMode()) return demoStore.getDashboardSummary();
    const res = await apiClient.get<Record<string, unknown>>("/dashboard");
    const raw = res.data;

    // Support both normalized test shape and vinxa-backend /api/v1/dashboard shape
    if (raw.stats && typeof raw.stats === "object") {
      return raw as unknown as DashboardSummary;
    }

    const actionSummary = (raw.actionItemsSummary ?? {}) as {
      pending?: number;
      completed?: number;
    };
    const recentMeetings = Array.isArray(raw.recentMeetings)
      ? (raw.recentMeetings as BackendMeeting[]).map(mapBackendMeeting)
      : [];
    const pendingTasksList = Array.isArray(raw.pendingActionItems)
      ? (raw.pendingActionItems as BackendActionItem[]).map(mapBackendActionItem)
      : [];
    const recentSummaries = Array.isArray(raw.recentSummaries)
      ? (
          raw.recentSummaries as Array<{
            meetingId: string;
            title?: string;
            meetingTitle?: string;
            summary: string;
            updatedAt?: string;
            recordedAt?: string;
          }>
        ).map((s) => ({
          meetingId: s.meetingId,
          meetingTitle: s.meetingTitle ?? s.title ?? "Meeting",
          recordedAt: s.recordedAt ?? s.updatedAt ?? new Date().toISOString(),
          summary: s.summary,
        }))
      : [];

    return {
      stats: {
        totalMeetings: Number(raw.totalMeetings ?? 0),
        totalRecordingSeconds: Math.round(
          Number(raw.totalRecordedMs ?? 0) / 1000
        ),
        pendingTasks: Number(actionSummary.pending ?? 0),
        completedTasks: Number(actionSummary.completed ?? 0),
      },
      recentMeetings,
      pendingTasksList,
      recentSummaries,
    };
  },

  async listMeetings(
    params: MeetingListParams = {}
  ): Promise<MeetingListResponse> {
    if (isDemoMode()) return demoStore.listMeetings(params);
    const query: Record<string, unknown> = {
      page: params.page ?? 1,
      limit: params.limit ?? 10,
    };
    if (params.search) query.q = params.search;
    if (params.status) query.status = params.status;
    if (params.dateFrom) query.from = params.dateFrom;
    if (params.dateTo) query.to = params.dateTo;

    const res = await apiClient.get<Record<string, unknown>>("/meetings", {
      params: query,
    });
    const raw = res.data;

    if (Array.isArray(raw.items)) {
      return {
        items: (raw.items as BackendMeeting[]).map(mapBackendMeeting),
        pagination: (raw.pagination as PaginationMeta) ?? {
          page: 1,
          limit: 10,
          total: raw.items.length,
          totalPages: 1,
        },
      };
    }

    const list = Array.isArray(raw.meetings)
      ? (raw.meetings as BackendMeeting[]).map(mapBackendMeeting)
      : [];
    return {
      items: list,
      pagination: {
        page: Number(raw.page ?? 1),
        limit: Number(raw.limit ?? 10),
        total: Number(raw.total ?? list.length),
        totalPages: Number(raw.totalPages ?? 1),
      },
    };
  },

  async createMeeting(payload: CreateMeetingPayload): Promise<Meeting> {
    if (isDemoMode()) return demoStore.createMeeting(payload);
    const recordingMode =
      payload.sourceType === "mic+tab" ? "combined" : payload.sourceType;
    const createRes = await apiClient.post<{ meeting: BackendMeeting }>(
      "/meetings",
      {
        title: payload.title,
        agenda: payload.agenda,
        language: payload.language,
        recordingMode,
      }
    );
    const created = createRes.data.meeting;
    // Transition created meeting into recording state with explicit consent
    const startRes = await apiClient.post<{ meeting: BackendMeeting }>(
      `/meetings/${encodeURIComponent(created.id)}/start`,
      { consentConfirmed: payload.consentConfirmed }
    );
    return mapBackendMeeting(startRes.data.meeting ?? created);
  },

  async getMeeting(meetingId: string): Promise<MeetingDetail> {
    if (isDemoMode()) {
      const m = demoStore.getMeeting(meetingId);
      if (!m) throw new Error("Demo meeting not found.");
      return m;
    }
    const res = await apiClient.get<{
      meeting: BackendMeeting;
      intelligence?: Record<string, unknown> | null;
      notes?: MeetingNotes | null;
      speakers?: Array<{ label?: string } | string>;
    }>(`/meetings/${encodeURIComponent(meetingId)}`);

    const base = mapBackendMeeting(res.data.meeting);
    const rawNotes = res.data.notes ?? res.data.intelligence;
    let notes: MeetingNotes | null = null;
    if (rawNotes && "summary" in rawNotes) {
      if ("decisions" in rawNotes && Array.isArray(rawNotes.decisions)) {
        const intel = rawNotes as {
          summary?: string;
          keyPoints?: string[];
          highlights?: string[];
          decisions?: Array<{
            text?: string;
            title?: string;
            owner?: string | null;
            evidence?: BackendActionItem["evidence"];
          }>;
          actions?: BackendActionItem[];
          actionItems?: BackendActionItem[];
          unresolvedQuestions?: Array<string | { id: string; question: string }>;
          editable?: boolean;
          status?: MeetingNotes["status"];
        };
        notes = {
          summary: intel.summary || "",
          keyPoints: intel.keyPoints ?? [],
          decisions: (intel.decisions ?? []).map((d, i) => ({
            id: `dec-${i}`,
            title: d.title ?? d.text ?? "",
            confirmedBy: d.owner ?? null,
            evidence: (d.evidence ?? []).map((ev) => ({
              segmentId: ev.segmentId,
              speaker: ev.speaker || "Speaker",
              startTime:
                typeof ev.startTime === "number"
                  ? ev.startTime
                  : Math.round((ev.startMs ?? 0) / 1000),
              quote: ev.quote ?? ev.excerpt ?? "",
            })),
          })),
          actionItems: (intel.actionItems ?? intel.actions ?? []).map(
            mapBackendActionItem
          ),
          highlights: Array.isArray(intel.highlights)
            ? intel.highlights.map((h, i) =>
                typeof h === "string"
                  ? { id: `hl-${i}`, timestampSeconds: 0, label: h }
                  : (h as unknown as MeetingNotes["highlights"][number])
              )
            : [],
          unresolvedQuestions: (intel.unresolvedQuestions ?? []).map((q, i) =>
            typeof q === "string"
              ? { id: `uq-${i}`, question: q, evidence: [] }
              : { ...q, evidence: [] }
          ),
          editable: intel.editable ?? true,
          status: intel.status ?? "ready",
        };
      }
    }

    const speakers = (res.data.speakers ?? []).map((s) =>
      typeof s === "string" ? s : s.label || "Speaker"
    );

    return {
      ...base,
      notes,
      speakers,
      canRetryProcessing: base.status === "failed" || base.status === "partial",
    };
  },

  async renameMeeting(meetingId: string, title: string): Promise<Meeting> {
    if (isDemoMode()) return demoStore.renameMeeting(meetingId, title);
    const res = await apiClient.patch<{ meeting: BackendMeeting }>(
      `/meetings/${encodeURIComponent(meetingId)}`,
      { title }
    );
    return mapBackendMeeting(res.data.meeting);
  },

  async deleteMeeting(meetingId: string): Promise<void> {
    if (isDemoMode()) {
      demoStore.deleteMeeting(meetingId);
      return;
    }
    await apiClient.delete(`/meetings/${encodeURIComponent(meetingId)}`);
  },

  async stopMeeting(
    meetingId: string,
    durationSeconds: number
  ): Promise<Meeting> {
    if (isDemoMode()) return demoStore.stopMeeting(meetingId, durationSeconds);
    const res = await apiClient.post<{ meeting: BackendMeeting }>(
      `/meetings/${encodeURIComponent(meetingId)}/stop`,
      { durationSeconds }
    );
    return mapBackendMeeting(res.data.meeting);
  },

  async retryProcessing(meetingId: string): Promise<MeetingDetail> {
    if (isDemoMode()) return demoStore.retryProcessing(meetingId);
    await apiClient.post(
      `/meetings/${encodeURIComponent(meetingId)}/notes/retry`,
      { preserveUserEdits: true }
    );
    return meetingService.getMeeting(meetingId);
  },
};
