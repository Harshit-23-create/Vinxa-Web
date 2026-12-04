# Vinxa Web — Frontend Implementation Checklist (93 Features)

Status Legend:
- `[ ]` Not started
- `[x]` Implemented and verified (client-side & unit/integration tests pass)
- `[~]` Implemented and tested client-side (mocked service layer); awaiting live backend endpoint integration
- `[!]` Blocked by missing dependency or backend support

> **Verification Summary**: ESLint (`npm run lint`) passed with 0 warnings/errors, TypeScript (`tsc --noEmit`) passed with 0 errors, Next.js production build (`npm run build`) built all 16 routes, and Vitest (`7` files, `32` tests) passed including the full button-clickability and AI chat audit ([button-and-chat-audit.test.tsx](./src/__tests__/button-and-chat-audit.test.tsx)). Because no backend server exists in this workspace (`C:\Users\jages\OneDrive\Desktop\EVOCS`), backend-dependent features are marked `[~]` with their exact backend endpoint documented in [FRONTEND_BACKEND_INTEGRATION.md](./FRONTEND_BACKEND_INTEGRATION.md). An explicit opt-in Demo Mode (`src/services/demo.store.ts`) is also available from `/login` and `/register` for local evaluation without altering real backend calls.

---

## MODULE 1 — AUTHENTICATION AND ONBOARDING (7)

1. [x] Landing page with product explanation and demo — `src/app/page.tsx`
2. [~] Register, login and logout — `src/app/login/page.tsx`, `src/app/register/page.tsx`, `src/services/auth.service.ts` *(Awaiting `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`)*
3. [~] Forgot password and password reset — `src/app/forgot-password/page.tsx`, `src/app/reset-password/page.tsx` *(Awaiting `POST /auth/forgot-password`, `POST /auth/reset-password`)*
4. [~] Persistent authenticated session — `src/contexts/AuthContext.tsx`, `src/services/api.ts` *(Awaiting `GET /auth/me`, `POST /auth/refresh`)*
5. [x] Protected routes and automatic redirects — `src/components/auth/ProtectedRoute.tsx` *(Verified in `src/__tests__/auth.test.tsx`)*
6. [~] First-time onboarding and microphone permission guide — `src/components/auth/OnboardingModal.tsx` *(Mic test client-side complete; awaiting `POST /auth/onboarding`)*
7. [x] Privacy policy and recording-consent explanation — `src/app/privacy/page.tsx`, `src/app/terms/page.tsx`

## MODULE 2 — DASHBOARD (8)

8. [~] Personalized greeting and overview — `src/app/(authenticated)/dashboard/page.tsx` *(Awaiting `GET /auth/me` & `GET /dashboard/summary`)*
9. [~] Real meeting counts and recording duration — `src/app/(authenticated)/dashboard/page.tsx` *(Awaiting `GET /dashboard/summary`)*
10. [~] Recent meetings list — `src/app/(authenticated)/dashboard/page.tsx` *(Awaiting `GET /dashboard/summary`)*
11. [~] Upcoming or pending action items — `src/app/(authenticated)/dashboard/page.tsx` *(Awaiting `GET /dashboard/summary`)*
12. [x] Search and filters — `src/app/(authenticated)/dashboard/page.tsx`
13. [x] Start new meeting button — `src/app/(authenticated)/dashboard/page.tsx`
14. [~] Recent AI summaries — `src/app/(authenticated)/dashboard/page.tsx` *(Awaiting `GET /dashboard/summary`)*
15. [x] Loading, empty and error states — `src/app/(authenticated)/dashboard/page.tsx`, `src/components/ui/skeleton.tsx`, `src/components/ui/empty-state.tsx`, `src/components/ui/error-state.tsx`

## MODULE 3 — LIVE MEETING STUDIO (14)

16. [x] Meeting title and optional agenda — `src/app/(authenticated)/meetings/new/page.tsx`
17. [x] Microphone device selector — `src/components/studio/AudioDeviceSelector.tsx` *(Verified in `src/__tests__/recording.test.tsx`)*
18. [x] Microphone permission and level meter — `src/hooks/useRecording.ts`, `src/components/studio/WaveformMeter.tsx` *(Verified in `src/__tests__/recording.test.tsx`)*
19. [x] Shared browser tab audio capture — `src/hooks/useRecording.ts` *(Verified `getDisplayMedia` & missing-audio recovery in `src/__tests__/recording.test.tsx`)*
20. [x] Separate mic and tab source controls — `src/app/(authenticated)/meetings/new/page.tsx`
21. [x] Recording consent confirmation — `src/app/(authenticated)/meetings/new/page.tsx`
22. [x] Start, pause/resume and stop controls — `src/hooks/useRecording.ts`, `src/app/(authenticated)/meetings/new/page.tsx` *(Verified in `src/__tests__/recording.test.tsx`)*
23. [x] Recording timer and connection status — `src/app/(authenticated)/meetings/new/page.tsx`, `src/components/studio/LiveTranscriptPanel.tsx`
24. [~] WebSocket streaming and reconnection states — `src/hooks/useWebSocket.ts` *(Socket.IO + native WS client implemented; awaiting live backend WS server)*
25. [~] Live interim and final transcript — `src/hooks/useTranscript.ts`, `src/components/studio/LiveTranscriptPanel.tsx` *(Deduplication & rendering verified in `src/__tests__/transcript-ws.test.tsx`; awaiting live WS events)*
26. [x] Speaker labels and timestamps — `src/components/studio/LiveTranscriptPanel.tsx`
27. [~] Live highlights when supported — `src/components/studio/LiveTranscriptPanel.tsx`, `src/services/transcript.service.ts` *(Awaiting `meeting:highlight` / `POST /meetings/:id/highlights`)*
28. [x] Audio device errors and recovery — `src/hooks/useRecording.ts` *(Verified in `src/__tests__/recording.test.tsx`)*
29. [x] Unsaved or interrupted recording warning — `src/app/(authenticated)/meetings/new/page.tsx`, `src/hooks/useRecording.ts`

## MODULE 4 — MEETING HISTORY (9)

30. [~] Meeting list with server pagination — `src/app/(authenticated)/meetings/page.tsx`, `src/hooks/useMeetings.ts` *(Verified in `src/__tests__/modules.test.tsx`; awaiting `GET /meetings`)*
31. [~] Search by title and date — `src/app/(authenticated)/meetings/page.tsx` *(Awaiting `GET /meetings?search=&dateFrom=&dateTo=`)*
32. [~] Filter by status and date — `src/app/(authenticated)/meetings/page.tsx` *(Awaiting `GET /meetings?status=`)*
33. [x] Meeting detail navigation — `src/app/(authenticated)/meetings/page.tsx`
34. [~] Rename and delete with confirmation — `src/app/(authenticated)/meetings/page.tsx` *(Confirmation & delete verified in `src/__tests__/modules.test.tsx`; awaiting `PATCH`/`DELETE /meetings/:id`)*
35. [x] Processing and failure indicators — `src/app/(authenticated)/meetings/page.tsx`
36. [~] Retry AI processing when supported — `src/app/(authenticated)/meetings/page.tsx` *(Awaiting `POST /meetings/:id/retry-processing`)*
37. [x] Meeting duration and speaker metadata — `src/app/(authenticated)/meetings/page.tsx`
38. [x] Transcript and notes availability status — `src/app/(authenticated)/meetings/page.tsx`

## MODULE 5 — AI NOTES AND MEETING DETAIL (12)

39. [~] Overview and structured summary — `src/app/(authenticated)/meetings/[meetingId]/page.tsx` *(Verified in `src/__tests__/modules.test.tsx`; awaiting `GET /meetings/:id`)*
40. [~] Confirmed decisions — `src/app/(authenticated)/meetings/[meetingId]/page.tsx` *(Awaiting `GET /meetings/:id`)*
41. [~] Action items with owners and deadlines — `src/app/(authenticated)/meetings/[meetingId]/page.tsx` *(Awaiting `GET /meetings/:id`)*
42. [~] Key highlights and unresolved questions — `src/app/(authenticated)/meetings/[meetingId]/page.tsx` *(Awaiting `GET /meetings/:id`)*
43. [x] Timestamped transcript viewer — `src/components/meetings/TranscriptViewer.tsx`
44. [x] Speaker-based transcript filtering — `src/components/meetings/TranscriptViewer.tsx` *(Verified in `src/__tests__/transcript-ws.test.tsx`)*
45. [x] Search within transcript — `src/components/meetings/TranscriptViewer.tsx` *(Verified in `src/__tests__/transcript-ws.test.tsx`)*
46. [x] Evidence-linked decisions and actions — `src/components/meetings/EvidenceBadge.tsx`
47. [x] Click evidence to jump to transcript segment — `src/app/(authenticated)/meetings/[meetingId]/page.tsx` *(Verified in `src/__tests__/modules.test.tsx`)*
48. [x] Copy and export notes — `src/utils/export.ts`, `src/app/(authenticated)/meetings/[meetingId]/page.tsx` *(Verified in `src/__tests__/capabilities.test.ts`)*
49. [x] Processing, partial and failed states — `src/app/(authenticated)/meetings/[meetingId]/page.tsx`
50. [~] Edit notes only if supported by backend — `src/app/(authenticated)/meetings/[meetingId]/page.tsx` *(Awaiting `PATCH /meetings/:id/notes`)*

## MODULE 6 — TASK MANAGEMENT (8)

51. [~] All assigned and unassigned action items — `src/app/(authenticated)/tasks/page.tsx`, `src/hooks/useTasks.ts` *(Awaiting `GET /tasks`)*
52. [x] Task status and priority — `src/app/(authenticated)/tasks/page.tsx`
53. [x] Owner and deadline display — `src/app/(authenticated)/tasks/page.tsx`
54. [~] Task search and filters — `src/app/(authenticated)/tasks/page.tsx` *(Awaiting `GET /tasks`)*
55. [~] Mark complete and reopen — `src/hooks/useTasks.ts`, `src/app/(authenticated)/tasks/page.tsx` *(Verified in `src/__tests__/modules.test.tsx`; awaiting `PATCH /tasks/:id`)*
56. [~] Edit or assign tasks with authorization — `src/app/(authenticated)/tasks/page.tsx` *(Awaiting `PATCH /tasks/:id` & capability flags)*
57. [x] Open originating meeting and evidence — `src/app/(authenticated)/tasks/page.tsx`
58. [~] Jira and Azure DevOps sync status — `src/app/(authenticated)/tasks/page.tsx` *(Awaiting `POST /tasks/:id/sync/*`)*

## MODULE 7 — MEETING AI ASSISTANT (8)

59. [~] Ask questions about selected meeting — `src/app/(authenticated)/assistant/page.tsx` *(Awaiting `POST /assistant/query`)*
60. [~] RAG-backed answers from actual transcripts — `src/services/assistant.service.ts` *(Awaiting `POST /assistant/query`)*
61. [x] Transcript evidence citations — `src/app/(authenticated)/assistant/page.tsx`
62. [x] Clickable citation timestamps — `src/app/(authenticated)/assistant/page.tsx`
63. [~] Conversation history when supported — `src/hooks/useMeetingAssistant.ts` *(Awaiting `GET /assistant/conversations`)*
64. [x] No-answer and insufficient-evidence states — `src/app/(authenticated)/assistant/page.tsx` *(Verified in `src/__tests__/modules.test.tsx`)*
65. [~] Streaming answers when supported — `src/services/assistant.service.ts` *(SSE parser implemented with REST fallback; awaiting `POST /assistant/query/stream`)*
66. [x] Query loading and error recovery — `src/app/(authenticated)/assistant/page.tsx`

## MODULE 8 — SHARING AND EXPORT (8)

67. [~] Create read-only share link — `src/components/meetings/ShareModal.tsx` *(Awaiting `POST /meetings/:id/share`)*
68. [~] Copy link and open preview — `src/components/meetings/ShareModal.tsx` *(Awaiting `GET/POST /meetings/:id/share`)*
69. [~] Set expiry and revoke sharing — `src/components/meetings/ShareModal.tsx` *(Awaiting `POST/DELETE /meetings/:id/share`)*
70. [~] Public notes page without authentication — `src/app/shared/meeting/[shareToken]/page.tsx` *(Awaiting `GET /public/meetings/:shareToken`)*
71. [x] Public evidence viewer for permitted notes — `src/app/shared/meeting/[shareToken]/page.tsx`
72. [x] Safe unavailable or expired-link page — `src/app/shared/meeting/[shareToken]/page.tsx` *(Verified in `src/__tests__/modules.test.tsx`)*
73. [x] Export Markdown and PDF — `src/utils/export.ts` *(Verified in `src/__tests__/capabilities.test.ts`)*
74. [x] Print-friendly notes layout — `src/app/globals.css`, `src/app/shared/meeting/[shareToken]/page.tsx`, `src/app/(authenticated)/meetings/[meetingId]/page.tsx`

## MODULE 9 — INTEGRATIONS AND SETTINGS (9)

75. [~] Profile and account settings — `src/app/(authenticated)/settings/page.tsx` *(Awaiting `GET/PATCH /settings`)*
76. [~] Audio preferences and input devices — `src/app/(authenticated)/settings/page.tsx` *(Awaiting `GET/PATCH /settings`)*
77. [~] Preferred transcription language — `src/app/(authenticated)/settings/page.tsx` *(Awaiting `GET/PATCH /settings`)*
78. [~] Recording privacy and retention settings — `src/app/(authenticated)/settings/page.tsx` *(Awaiting `GET/PATCH /settings`)*
79. [~] Jira connection and status — `src/app/(authenticated)/settings/page.tsx` *(Awaiting `GET/POST/DELETE /integrations/jira*`)*
80. [~] Azure DevOps connection and status — `src/app/(authenticated)/settings/page.tsx` *(Awaiting `GET/POST/DELETE /integrations/azure-devops*`)*
81. [~] Notification preferences — `src/app/(authenticated)/settings/page.tsx` *(Awaiting `GET/PATCH /settings`)*
82. [~] Delete account and data when supported — `src/app/(authenticated)/settings/page.tsx` *(Awaiting `DELETE /account`)*
83. [x] Theme and accessibility preferences — `src/app/(authenticated)/settings/page.tsx`, `src/contexts/ThemeContext.tsx`

## MODULE 10 — PRODUCTION UI AND QUALITY (10)

84. [x] Responsive desktop, tablet and mobile layouts — `src/components/layout/AppShell.tsx`, `src/components/layout/Sidebar.tsx`, `src/app/globals.css`
85. [x] Light and dark theme — `src/contexts/ThemeContext.tsx`, `src/components/layout/ThemeToggle.tsx` *(Verified in `src/__tests__/modules.test.tsx`)*
86. [x] Keyboard accessibility and visible focus — `src/app/globals.css`, `src/components/ui/`
87. [x] Accessible dialogs and forms — `src/components/ui/dialog.tsx`, `src/components/ui/confirm-dialog.tsx`
88. [x] Toast notifications and inline validation — `src/contexts/ToastContext.tsx`, `src/schemas/`
89. [x] Skeleton loading states — `src/components/ui/skeleton.tsx`
90. [x] Network offline and reconnection states — `src/components/layout/NetworkBanner.tsx`, `src/contexts/CapabilityContext.tsx`
91. [x] Error boundaries and not-found pages — `src/app/error.tsx`, `src/app/not-found.tsx`
92. [x] No fake buttons or fabricated data — Audited across `src/`
93. [x] Secure handling of authentication and share tokens — `src/services/api.ts`, `src/utils/format.ts` *(Verified in `src/__tests__/auth.test.tsx` & `src/__tests__/capabilities.test.ts`)*
