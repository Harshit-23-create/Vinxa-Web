export type CapabilityKey =
  | "auth"
  | "passwordReset"
  | "dashboard"
  | "meetings"
  | "recording"
  | "transcription"
  | "highlights"
  | "aiNotes"
  | "editNotes"
  | "tasks"
  | "assistant"
  | "assistantStreaming"
  | "sharing"
  | "integrations"
  | "deleteAccount";

export type CapabilityAvailability = "available" | "unavailable" | "checking";

export interface CapabilityState {
  status: CapabilityAvailability;
  reason?: string;
  endpoint?: string;
}

export type CapabilityMap = Record<CapabilityKey, CapabilityState>;

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  onboardingCompleted: boolean;
  micPermissionGranted?: boolean;
  preferredLanguage?: string;
  role?: string;
  createdAt?: string;
}

export type MeetingStatus =
  | "recording"
  | "processing"
  | "completed"
  | "partial"
  | "failed";

export interface Meeting {
  id: string;
  title: string;
  agenda?: string | null;
  status: MeetingStatus;
  durationSeconds: number;
  speakerCount: number;
  hasTranscript: boolean;
  hasNotes: boolean;
  language?: string;
  sourceType?: "mic" | "tab" | "mic+tab";
  summaryPreview?: string | null;
  errorMessage?: string | null;
  recordedAt: string;
  createdAt: string;
  updatedAt?: string;
}

export interface EvidenceReference {
  segmentId: string;
  speaker: string;
  startTime: number;
  endTime?: number;
  quote: string;
}

export interface DecisionItem {
  id: string;
  title: string;
  rationale?: string | null;
  confirmedBy?: string | null;
  evidence: EvidenceReference[];
}

export type TaskStatus = "pending" | "in_progress" | "completed";
export type TaskPriority = "low" | "medium" | "high" | "urgent";

export interface ExternalSyncStatus {
  synced: boolean;
  externalId?: string | null;
  externalUrl?: string | null;
  lastSyncedAt?: string | null;
  error?: string | null;
}

export interface TaskItem {
  id: string;
  meetingId: string;
  meetingTitle?: string;
  title: string;
  description?: string | null;
  owner?: string | null;
  dueDate?: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  evidence: EvidenceReference[];
  jiraSync?: ExternalSyncStatus;
  azureDevOpsSync?: ExternalSyncStatus;
  canEdit?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface HighlightItem {
  id: string;
  segmentId?: string | null;
  timestampSeconds: number;
  label: string;
  note?: string | null;
  speaker?: string | null;
  createdAt?: string;
}

export interface UnresolvedQuestion {
  id: string;
  question: string;
  raisedBy?: string | null;
  evidence: EvidenceReference[];
}

export interface MeetingNotes {
  summary: string;
  keyPoints: string[];
  decisions: DecisionItem[];
  actionItems: TaskItem[];
  highlights: HighlightItem[];
  unresolvedQuestions: UnresolvedQuestion[];
  editable: boolean;
  generatedAt?: string;
  status: "ready" | "processing" | "partial" | "failed" | "unavailable";
  errorMessage?: string | null;
}

export interface TranscriptSegment {
  id: string;
  tempId?: string;
  speaker: string;
  text: string;
  startTime: number;
  endTime?: number;
  isFinal: boolean;
  confidence?: number;
  highlighted?: boolean;
}

export interface MeetingDetail extends Meeting {
  notes?: MeetingNotes | null;
  speakers: string[];
  canRetryProcessing?: boolean;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface DashboardSummary {
  stats: {
    totalMeetings: number;
    totalRecordingSeconds: number;
    pendingTasks: number;
    completedTasks: number;
  };
  recentMeetings: Meeting[];
  pendingTasksList: TaskItem[];
  recentSummaries: Array<{
    meetingId: string;
    meetingTitle: string;
    recordedAt: string;
    summary: string;
  }>;
}

export interface AssistantCitation {
  segmentId: string;
  meetingId: string;
  meetingTitle?: string;
  speaker: string;
  timestampSeconds: number;
  quote: string;
}

export interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: AssistantCitation[];
  insufficientEvidence?: boolean;
  createdAt: string;
}

export interface AssistantConversation {
  id: string;
  meetingId: string;
  meetingTitle?: string;
  title: string;
  updatedAt: string;
}

export interface ShareConfig {
  token: string;
  shareUrl: string;
  expiresAt: string | null;
  allowEvidence: boolean;
  allowTranscript: boolean;
  createdAt: string;
  revoked?: boolean;
}

export interface PublicSharedMeeting {
  title: string;
  recordedAt: string;
  durationSeconds: number;
  speakerCount: number;
  notes: Pick<
    MeetingNotes,
    "summary" | "keyPoints" | "decisions" | "actionItems" | "highlights" | "unresolvedQuestions"
  >;
  allowEvidence: boolean;
  allowTranscript: boolean;
  segments?: TranscriptSegment[];
  expiresAt?: string | null;
}

export interface IntegrationConnection {
  connected: boolean;
  accountName?: string | null;
  workspaceUrl?: string | null;
  projectKey?: string | null;
  lastCheckedAt?: string | null;
  error?: string | null;
}

export interface UserSettings {
  profile: {
    name: string;
    email: string;
  };
  audio: {
    preferredMicDeviceId: string;
    noiseSuppression: boolean;
    echoCancellation: boolean;
    autoGainControl: boolean;
  };
  language: {
    preferredTranscriptionLanguage: string;
  };
  privacy: {
    retentionDays: number;
    requireConsentPrompt: boolean;
    allowModelTraining: boolean;
  };
  notifications: {
    emailOnSummaryReady: boolean;
    emailOnTaskAssigned: boolean;
    inAppToasts: boolean;
  };
  accessibility: {
    reducedMotion: boolean;
    highContrastFocus: boolean;
  };
}
