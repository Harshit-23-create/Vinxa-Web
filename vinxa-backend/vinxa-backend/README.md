# Vinxa Web Backend

Zero-install AI meeting intelligence backend built with Node.js 22+, Express 5, TypeScript, MongoDB/Mongoose, WebSockets (`ws`), Deepgram Live Transcription, and Google Gemini structured AI notes.

## Prerequisites

- Node.js `>= 22.12.0`
- MongoDB Atlas (or local MongoDB `>= 6.0`)
- Deepgram API key (for live speech recognition & speaker diarization)
- Google Gemini API key (for structured AI meeting notes)
- Optional SMTP credentials (for password reset emails)

## Local Setup

```bash
npm ci
cp .env.example .env
# Edit .env with your real MongoDB, JWT, Deepgram, Gemini, and optional SMTP credentials
npm run typecheck
npm run build
npm test
npm run dev
```

## Production Build & Run

```bash
npm ci
npm run build
npm start
```

> **Hosting requirement:** Deploy on a persistent WebSocket-compatible host (Render Web Service, Railway, Fly.io, or Docker container). Do **not** deploy to stateless serverless functions.

## Health & Readiness Probes

- `GET /health` — liveness & database ping check (`200` when DB is up, `503` when down)
- `GET /ready` — readiness probe (`200` when DB is up and server is not shutting down, `503` otherwise)

## Documentation

- OpenAPI 3.1 Specification: [docs/openapi.yaml](docs/openapi.yaml)
- WebSocket Audio Protocol: [docs/websocket-protocol.md](docs/websocket-protocol.md)
- Frontend Integration Guide: [FRONTEND_INTEGRATION.md](FRONTEND_INTEGRATION.md)
- Audit Report: [AUDIT_REPORT.md](AUDIT_REPORT.md)
- Feature Matrix: [BACKEND_STATUS.md](BACKEND_STATUS.md)
- Test Report: [TEST_REPORT.md](TEST_REPORT.md)
