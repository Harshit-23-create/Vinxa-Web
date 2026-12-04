# Vinxa Web — Frontend–Backend Integration Specification

This document defines the centralized API contract, WebSocket protocol, authentication expectations, and capability-detection behavior used by **Vinxa Web** (`src/services/`).

> **Important Backend Compatibility Principle**
> No backend repository exists in this workspace yet. Every frontend service calls real REST/WebSocket endpoints configured via `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_WS_URL`. When the backend is offline or an endpoint returns `404` / `501` / `503`, the frontend capability layer marks that feature unavailable and renders an explicit unavailable state—never fabricated data.

---

## 1. Environment Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:5000/api` | Base REST API URL |
| `NEXT_PUBLIC_WS_URL` | `ws://localhost:5000` | Base WebSocket / Socket.IO URL |
| `NEXT_PUBLIC_WS_TRANSPORT` | `auto` | `auto` \| `socketio` \| `native` |
| `NEXT_PUBLIC_APP_NAME` | `Vinxa Web` | Display name in UI |

---

## 2. Authentication & Session Security

- **Primary mechanism**: `HttpOnly`, `SameSite=Lax` cookies (`withCredentials: true` on all authenticated requests).
- **Bearer fallback**: If login/refresh returns an `accessToken` in JSON, it is stored **only in memory** (never in `localStorage` or `sessionStorage`) and attached via `Authorization: Bearer <token>`.
- **Session restoration**: On app mount, `authService.getSession()` calls `GET /auth/me` (and on `401`, attempts `POST /auth/refresh` once before clearing auth state).
- **Expired sessions**: Global Axios response interceptor emits an `auth:expired` event on unrecoverable `401` responses and redirects protected routes to `/login?reason=session_expired`.

### Auth Endpoints

| Feature | Method & Path | Request Body | Response Body | Status |
| --- | --- | --- | --- | --- |
| Capability discovery | `GET /capabilities` (fallback `GET /health`) | — | `{ capabilities: Record<CapabilityKey, boolean> }` | Pending backend |
| Register | `POST /auth/register` | `{ name, email, password, acceptPrivacy, recordingConsentAck }` | `{ user, accessToken? }` | Pending backend |
| Login | `POST /auth/login` | `{ email, password }` | `{ user, accessToken? }` | Pending backend |
| Logout | `POST /auth/logout` | — | `{ success: true }` | Pending backend |
| Current user | `GET /auth/me` | — | `{ user }` | Pending backend |
| Refresh session | `POST /auth/refresh` | — | `{ user?, accessToken? }` | Pending backend |
| Forgot password | `POST /auth/forgot-password` | `{ email }` | `{ message }` | Pending backend |
| Reset password | `POST /auth/reset-password` | `{ token, password }` | `{ message }` | Pending backend |
| Complete onboarding | `POST /auth/onboarding` | `{ completed: true, micPermissionGranted?: boolean }` | `{ user }` | Pending backend |

---

## 3. Dashboard & Meetings Endpoints

| Feature | Method & Path | Query / Body | Response Body | Status |
| --- | --- | --- | --- | --- |
| Dashboard overview | `GET /dashboard/summary` | — | `{ stats: { totalMeetings, totalRecordingSeconds, pendingTasks, completedTasks }, recentMeetings, pendingTasksList, recentSummaries }` | Pending backend |
| List meetings | `GET /meetings` | `?page=1&limit=10&search=&status=&dateFrom=&dateTo=` | `{ items: Meeting[], pagination: { page, limit, total, totalPages } }` | Pending backend |
| Create meeting | `POST /meetings` | `{ title, agenda?, language?, sourceType, consentConfirmed }` | `{ meeting: Meeting }` | Pending backend |
| Get meeting detail | `GET /meetings/:meetingId` | — | `{ meeting: MeetingDetail }` | Pending backend |
| Rename / update meeting | `PATCH /meetings/:meetingId` | `{ title?, agenda? }` | `{ meeting: Meeting }` | Pending backend |
| Delete meeting | `DELETE /meetings/:meetingId` | — | `{ success: true }` | Pending backend |
| Retry AI processing | `POST /meetings/:meetingId/retry-processing` | — | `{ meeting: MeetingDetail }` | Pending backend |
| Finalize recording | `POST /meetings/:meetingId/stop` | `{ durationSeconds }` | `{ meeting: Meeting }` | Pending backend |

---

## 4. Transcript, Highlights & AI Notes Endpoints

| Feature | Method & Path | Query / Body | Response Body | Status |
| --- | --- | --- | --- | --- |
| Get transcript segments | `GET /meetings/:meetingId/transcript` | `?speaker=&q=` | `{ segments: TranscriptSegment[], speakers: string[] }` | Pending backend |
| Create live highlight | `POST /meetings/:meetingId/highlights` | `{ segmentId?, timestampSeconds, label, note? }` | `{ highlight: HighlightItem }` | Pending backend |
| Get AI notes | `GET /meetings/:meetingId/notes` | — | `{ notes: MeetingNotes }` | Pending backend |
| Update AI notes (if supported) | `PATCH /meetings/:meetingId/notes` | `{ summary?, decisions?, unresolvedQuestions? }` | `{ notes: MeetingNotes }` | Pending backend |

---

## 5. Live Meeting WebSocket Protocol

Supports Socket.IO (`NEXT_PUBLIC_WS_TRANSPORT=socketio`) or native WebSocket (`native`), defaulting to `auto` (Socket.IO to `${NEXT_PUBLIC_WS_URL}/meetings` or native WS `${NEXT_PUBLIC_WS_URL}/ws/meetings/:meetingId`).

### Client → Server Events

| Event | Payload | Description |
| --- | --- | --- |
| `meeting:join` | `{ meetingId, language?, sources: { mic: boolean, tab: boolean } }` | Joins live meeting transcription room |
| `audio:chunk` | `{ meetingId, seq, mimeType, source: 'mic' \| 'tab' \| 'mixed', timestampMs, data: ArrayBuffer \| string }` | Streams MediaRecorder audio chunk |
| `meeting:pause` | `{ meetingId, elapsedSeconds }` | Notifies server recording paused |
| `meeting:resume` | `{ meetingId, elapsedSeconds }` | Notifies server recording resumed |
| `meeting:highlight` | `{ meetingId, timestampSeconds, note? }` | Marks live highlight moment |
| `meeting:stop` | `{ meetingId, durationSeconds }` | Ends live audio stream and triggers AI note generation |

### Server → Client Events

| Event | Payload | Description |
| --- | --- | --- |
| `session:ready` | `{ meetingId, sessionId }` | Confirms live transcription session is active |
| `transcript:interim` | `{ id, tempId?, speaker, text, startTime, endTime?, confidence? }` | Live mutable partial transcript |
| `transcript:final` | `{ id, tempId?, speaker, text, startTime, endTime, confidence? }` | Finalized deduplicated transcript segment |
| `highlight:created` | `{ id, timestampSeconds, label, segmentId? }` | Confirms server-persisted live highlight |
| `meeting:status` | `{ meetingId, status: 'recording' \| 'processing' \| 'completed' \| 'partial' \| 'failed', message? }` | Processing lifecycle update |
| `error` | `{ code, message, recoverable: boolean }` | Stream or ASR error |

---

## 6. Tasks & External Sync Endpoints

| Feature | Method & Path | Query / Body | Response Body | Status |
| --- | --- | --- | --- | --- |
| List tasks | `GET /tasks` | `?search=&status=&priority=&meetingId=` | `{ tasks: TaskItem[], capabilities: { canEdit, canAssign, canSyncJira, canSyncAzureDevOps } }` | Pending backend |
| Update task | `PATCH /tasks/:taskId` | `{ title?, description?, status?, priority?, owner?, dueDate? }` | `{ task: TaskItem }` | Pending backend |
| Sync task to Jira | `POST /tasks/:taskId/sync/jira` | — | `{ task: TaskItem }` | Pending backend |
| Sync task to Azure DevOps | `POST /tasks/:taskId/sync/azure-devops` | — | `{ task: TaskItem }` | Pending backend |

---

## 7. RAG Meeting AI Assistant Endpoints

| Feature | Method & Path | Query / Body | Response Body | Status |
| --- | --- | --- | --- | --- |
| List conversations | `GET /assistant/conversations` | `?meetingId=` | `{ conversations: AssistantConversation[] }` | Pending backend |
| Get conversation messages | `GET /assistant/conversations/:conversationId` | — | `{ conversation: AssistantConversation, messages: AssistantMessage[] }` | Pending backend |
| Ask question (REST) | `POST /assistant/query` | `{ meetingId, question, conversationId? }` | `{ conversationId, answer, citations: EvidenceCitation[], insufficientEvidence: boolean }` | Pending backend |
| Ask question (SSE stream) | `POST /assistant/query/stream` | `{ meetingId, question, conversationId? }` | `text/event-stream` chunks `{ type: 'delta' \| 'citations' \| 'done' \| 'error', ... }` | Pending backend |

---

## 8. Sharing & Public Notes Endpoints

| Feature | Method & Path | Query / Body | Response Body | Status |
| --- | --- | --- | --- | --- |
| Get share settings | `GET /meetings/:meetingId/share` | — | `{ share: ShareConfig \| null }` | Pending backend |
| Create / update share link | `POST /meetings/:meetingId/share` | `{ expiresAt?, allowEvidence?: boolean, allowTranscript?: boolean }` | `{ share: ShareConfig }` | Pending backend |
| Revoke share link | `DELETE /meetings/:meetingId/share` | — | `{ success: true }` | Pending backend |
| Public shared notes (no auth) | `GET /public/meetings/:shareToken` | — | `{ meeting: PublicSharedMeeting }` | Pending backend |
| Export Markdown (or client build from notes) | `GET /meetings/:meetingId/export?format=md` | — | `text/markdown` | Pending backend |

---

## 9. Settings & Integrations Endpoints

| Feature | Method & Path | Query / Body | Response Body | Status |
| --- | --- | --- | --- | --- |
| Get user settings | `GET /settings` | — | `{ settings: UserSettings }` | Pending backend |
| Update user settings | `PATCH /settings` | Partial `UserSettings` | `{ settings: UserSettings }` | Pending backend |
| Integration statuses | `GET /integrations` | — | `{ jira: IntegrationStatus, azureDevOps: IntegrationStatus }` | Pending backend |
| Connect Jira | `POST /integrations/jira/connect` | `{ baseUrl, email, apiToken, projectKey }` | `{ jira: IntegrationStatus }` | Pending backend |
| Disconnect Jira | `DELETE /integrations/jira` | — | `{ jira: IntegrationStatus }` | Pending backend |
| Connect Azure DevOps | `POST /integrations/azure-devops/connect` | `{ organization, project, personalAccessToken }` | `{ azureDevOps: IntegrationStatus }` | Pending backend |
| Disconnect Azure DevOps | `DELETE /integrations/azure-devops` | — | `{ azureDevOps: IntegrationStatus }` | Pending backend |
| Delete account & data | `DELETE /account` | `{ confirmation: string }` | `{ success: true }` | Pending backend |
