# Frontend Integration Guide

This guide documents all backend API and WebSocket contracts and highlights updates made during backend repair and completion.

## 1. Authentication & Sessions

- **Access + Refresh Tokens:** `POST /api/v1/auth/register` and `POST /api/v1/auth/login` still return `user`, `token`, and `expiresAt`, and now additionally return `refreshToken` and `refreshExpiresAt`.
- **Silent Token Refresh:** Call `POST /api/v1/auth/refresh` with `{ "refreshToken": "..." }` when the access token approaches expiry. Refresh tokens rotate on every use; reusing a rotated token revokes the entire session family (`401 REFRESH_TOKEN_REUSED`).
- **Password Reset:** Call `POST /api/v1/auth/forgot-password` (`{ email }`) and `POST /api/v1/auth/reset-password` (`{ token, password }`). Configure `FRONTEND_RESET_URL` on the backend to match your frontend reset route.
- **Onboarding & Consent:** Use `GET /api/v1/users/me`, `PATCH /api/v1/users/me`, and `POST /api/v1/users/me/onboarding` to persist `onboardingCompleted`, `onboardingStep`, `privacyPolicyAccepted`, and `recordingConsentDefault`.

## 2. Live Meeting Studio (REST + WebSocket)

### Lifecycle States
`created` → `recording` ↔ `paused` → `finalizing` → `processing` → `completed`  
Additional states: `interrupted` (resumable via `POST /api/v1/meetings/:id/resume`), `failed` (retryable via `POST /api/v1/meetings/:id/notes/retry`).

### REST Endpoints
- `POST /api/v1/meetings` now accepts optional `agenda`, `language`, and `recordingMode` (`"mic" | "tab" | "combined"`).
- `POST /api/v1/meetings/:id/start` requires `{ "consentConfirmed": true }`.
- `POST /api/v1/meetings/:id/pause` and `POST /api/v1/meetings/:id/resume` control pause/resume and preserve `activeDurationMs` accurately.
- `PATCH /api/v1/meetings/:id/sources` accepts `{ "source": "mic" | "tab", "muted"?: boolean, "active"?: boolean }`.
- `POST /api/v1/meetings/:id/stop` now correctly returns `{ "meeting": { ... } }` (previously returned empty JSON).

### WebSocket Upgrade & Audio Framing
- Connect to `ws(s)://<host>/ws/meetings/<meetingId>` with subprotocols `['vinxa.v1', 'bearer.<accessToken>']`.
- Existing **raw 16-bit LE PCM @ 16 kHz mono** clients continue to work out-of-the-box (`framing: "raw"` default).
- For **dual-source (`mic` + `tab`), sequence tracking, duplicate protection, and gap detection**, send `"framing": "framed"` and `"sources": ["mic", "tab"]` in `audio.start`, and prepend the 20-byte `VXAF` header described in [docs/websocket-protocol.md](docs/websocket-protocol.md) before each PCM frame.

## 3. Meeting Details, Speakers, Highlights, Action Items & Export

- **Transcript filtering:** `GET /api/v1/meetings/:id/transcript?page=1&limit=100&q=keyword&speaker=0&source=mic`
- **Speakers:** `GET /api/v1/meetings/:id/speakers` and `PATCH /api/v1/meetings/:id/speakers/:speakerId` (`{ "label": "Alice" }`).
- **Highlights:** `GET/POST /api/v1/meetings/:id/highlights` and `PATCH/DELETE /api/v1/meetings/:id/highlights/:highlightId` (or live via WS `highlight.add`).
- **Notes editing & versioning:** `GET /api/v1/meetings/:id/notes`, `PATCH /api/v1/meetings/:id/notes`, `GET /api/v1/meetings/:id/notes/versions`, `POST /api/v1/meetings/:id/notes/retry`.
- **Action items:** `GET/POST /api/v1/meetings/:id/action-items` and `GET/PATCH/DELETE /api/v1/action-items`.
- **Export:** `GET /api/v1/meetings/:id/export?format=md|txt|json`.
