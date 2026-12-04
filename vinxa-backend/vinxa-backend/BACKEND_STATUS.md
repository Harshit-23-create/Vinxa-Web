# Vinxa Web Backend — Feature Status Matrix

Last updated: 2026-12-04

| Module | Feature | Status | Notes / Verification |
|---|---|---|---|
| **Build & Server** | TypeScript compilation (`typecheck`, `build`) | WORKING | `tsc --noEmit` & `tsc` pass cleanly |
| **Build & Server** | Startup env validation & graceful shutdown | WORKING | Zod startup validation + stream/DB graceful shutdown |
| **Build & Server** | `/health` and `/ready` endpoints | WORKING | Verified via integration tests (incl. 503 on shutdown) |
| **Build & Server** | Redacted structured logging & error handler | WORKING | Verified via unit test |
| **Module A: Auth & Onboarding** | Register, login, logout, `/me` | WORKING | Verified via integration tests |
| **Module A: Auth & Onboarding** | Rotating refresh tokens & reuse detection + `logout-all` | WORKING | Verified via integration tests |
| **Module A: Auth & Onboarding** | Forgot password & SMTP password reset | WORKING | Verified with mocked SMTP sender; live SMTP server UNVERIFIED without SMTP creds |
| **Module A: Auth & Onboarding** | `/api/v1/users/me` profile, onboarding, privacy & consent | WORKING | Verified via integration tests |
| **Module B: Dashboard** | Aggregated meeting stats, failed/interrupted counts, recent meetings | WORKING | Verified via integration tests |
| **Module B: Dashboard** | Real pending, upcoming, overdue action items & filters/sorting | WORKING | Verified via integration tests |
| **Module C: Live Studio** | Meeting create/start/pause/resume/stop & consent validation | WORKING | Verified via integration tests |
| **Module C: Live Studio** | Full lifecycle (`paused`, `finalizing`, `interrupted`) & recovery | WORKING | Verified via integration & WS tests |
| **Module C: Live Studio** | Authenticated WS + raw PCM & `VXAF` framed binary protocol | WORKING | Verified via WS integration tests |
| **Module C: Live Studio** | Sequence tracking, duplicate drop, gap detection, source controls | WORKING | Verified via WS integration tests |
| **Module C: Live Studio** | Live highlights & timestamp bookmarks | WORKING | Verified via WS & REST |
| **Module C: Live Studio** | Deepgram live transcription + diarization (`diarize: true`) | UNVERIFIED (LIVE API) | SDK integration fixed & unit-tested; live Deepgram API call requires valid key in runtime |
| **Module D: History** | Paginated list, search, status/date filters, sort, rename, delete | WORKING | Verified via integration tests |
| **Module E: AI Notes & Details** | Gemini structured JSON + Zod + evidence verification | WORKING (MOCKED) / UNVERIFIED (LIVE API) | Verified with mocked generator; live Gemini API call requires valid key in runtime |
| **Module E: AI Notes & Details** | Transcript keyword search & speaker/source filter | WORKING | Verified via integration tests |
| **Module E: AI Notes & Details** | Speakers collection & speaker renaming | WORKING | Verified via integration tests |
| **Module E: AI Notes & Details** | Notes editing, versioning, edit-preserving regeneration, retry | WORKING | Verified via integration tests |
| **Module E: AI Notes & Details** | Action items CRUD & status updates | WORKING | Verified via integration tests |
| **Module E: AI Notes & Details** | Exports (`md`, `txt`, `json`) | WORKING | Verified via integration tests |
| **Module E: AI Notes & Details** | Persistent `ProcessingJob` & safe empty-transcript handling | WORKING | Verified via integration tests |
| **Deployment** | Dockerfile, Render/Railway config, OpenAPI, `.env.example` | WORKING | Production build & artifacts verified |
