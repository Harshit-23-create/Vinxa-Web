# Audio WebSocket Protocol (v1)

## Connect
`ws(s)://<host>/ws/meetings/<meetingId>`

The meeting must belong to the authenticated user and be in `recording` state (`POST /api/v1/meetings/<id>/start` or `POST /api/v1/meetings/<id>/resume` first).

Authenticate via WebSocket subprotocols (recommended for browsers) or `Authorization: Bearer <token>` header (non-browser clients). Never place JWTs in query strings.

```js
const ws = new WebSocket(url, ['vinxa.v1', `bearer.${token}`]);
```

Refused upgrades return HTTP `401` (unauthorized), `403` (origin mismatch), `404` (invalid meeting ID or not found), `409` (not recording / missing consent), or `503` (gateway unavailable).

---

## Handshake & Flow

1. **Server → Client:** `session.ready`
   ```json
   {
     "type": "session.ready",
     "meetingId": "65f...",
     "format": { "encoding": "linear16", "sampleRate": 16000, "channels": 1 },
     "maxFrameBytes": 32000,
     "recordingMode": "combined",
     "language": "en",
     "activeDurationMs": 0,
     "framingSupported": ["raw", "framed"]
   }
   ```
2. **Client → Server:** `audio.start`
   ```json
   {
     "type": "audio.start",
     "format": { "encoding": "linear16", "sampleRate": 16000, "channels": 1 },
     "framing": "framed",
     "sources": ["mic", "tab"]
   }
   ```
   - `framing` is optional (`"raw"` by default for backward compatibility, or `"framed"` for sequence/source/timestamp headers).
   - `sources` is optional (`["mic"]`, `["tab"]`, or `["mic", "tab"]`). When both `mic` and `tab` are passed, the backend opens an independent Deepgram transcription stream per source.
3. **Server → Client:** `audio.started`
   ```json
   {
     "type": "audio.started",
     "transcription": true,
     "framing": "framed",
     "sources": ["mic", "tab"],
     "streamNumbers": [{ "source": "mic", "streamNumber": 1 }, { "source": "tab", "streamNumber": 2 }],
     "timelineOffsetMs": 0
   }
   ```
4. **Client → Server:** Binary PCM frames (16-bit signed little-endian PCM, 16 kHz mono, ~100 ms = 3200 bytes, max 32000 bytes PCM payload).

---

## Binary Audio Formats

### Mode A: Raw PCM (`framing: "raw"`, default)
Send raw 16-bit signed little-endian PCM bytes directly as binary WebSocket frames (2 to 32000 bytes, even byte length).

### Mode B: Framed Binary Packet (`framing: "framed"`, recommended for production)
Prepend a **20-byte little-endian header** before the PCM payload:

| Offset | Size | Type | Description |
|---|---|---|---|
| `0..3` | 4 | ASCII | Magic bytes `"VXAF"` (`0x56 0x58 0x41 0x46`) |
| `4` | 1 | `uint8` | Protocol version (`1`) |
| `5` | 1 | `uint8` | Source ID (`0` = combined, `1` = mic, `2` = tab) |
| `6..7` | 2 | `uint16LE` | Flags (`0`) |
| `8..11` | 4 | `uint32LE` | Monotonic sequence number per source (`seq >= 0`) |
| `12..19` | 8 | `float64LE` | Client capture timestamp in ms (`Date.now()`) |
| `20..N` | 2..32000 | PCM | Raw 16-bit signed LE PCM @ 16 kHz mono |

- **Duplicate prevention:** If `seq <= lastSeq` for that source, the frame is dropped without re-transcribing and acknowledged with `duplicate: true`.
- **Gap detection:** If `seq > lastSeq + 1`, the gap is persisted to `RecordingSession.gaps` and reported via `audio.gap`.

---

## Client Control Messages

| `type` | Payload | Behavior |
|---|---|---|
| `audio.start` | `{ format, framing?, sources? }` | Starts Deepgram stream(s) |
| `audio.pause` | `{}` | Flushes Deepgram stream(s), updates `activeDurationMs`, transitions meeting to `paused` |
| `audio.resume` | `{}` | Transitions meeting `paused -> recording`, opens new Deepgram stream(s) preserving timeline offset |
| `audio.stop` | `{}` | Flushes audio, emits `audio.stopped`, closes socket `1000` |
| `source.state` | `{ source: "mic" \| "tab", muted?, active? }` | Mutes/unmutes or toggles source server-side and emits `source.updated` |
| `highlight.add` | `{ note, title?, timestampMs?, segmentId? }` | Saves live timestamped bookmark and emits `highlight.created` |
| `ping` | `{}` | Replies with `{ type: "pong", serverTimeMs }` |

---

## Server Events

| `type` | Fields |
|---|---|
| `session.ready` | `meetingId`, `format`, `maxFrameBytes`, `recordingMode`, `language`, `activeDurationMs`, `framingSupported` |
| `audio.started` | `transcription`, `framing`, `sources`, `streamNumbers`, `timelineOffsetMs` |
| `audio.ack` | `source`, `seq`, `duplicate`, `receivedBytes`, `audioMs` |
| `audio.gap` | `source`, `fromSeq`, `toSeq`, `missingFrames`, `atMs` |
| `audio.paused` | `activeDurationMs` |
| `audio.resumed` | `activeDurationMs`, `timelineOffsetMs`, `streamNumbers` |
| `source.updated` | `source`, `active`, `muted` |
| `transcript.interim` | `source`, `segments[]`: `{ streamNumber, source, speaker, text, startMs, endMs, confidence }` |
| `transcript.final` | `speechFinal`, `source`, `segment`: persisted record with `id`, `speakerLabel`, `words[]` |
| `speaker.detected` | `speaker`: `{ id, streamNumber, speakerNumber, source, label }` |
| `highlight.created` | `highlight`: saved highlight record |
| `audio.backpressure` | `bufferedBytes` |
| `audio.stopped` | `receivedBytes`, `audioMs` |
| `meeting.status` | `status` (`finalizing` \| `completed` \| `failed`), `failureReason?` |
| `error` | `code`, `message`, `fatal` |

---

## Limits & Close Codes

- `audio.start` must arrive within **15 s**; audio idle timeout is **60 s** while streaming (pauses do not time out).
- Catch-up burst allowance: **10 s** of audio, refilled at **1.5x** real-time rate.
- WebSocket heartbeat `ping`/`pong` every **30 s**.
- Close codes: `1000` (clean stop), `1001` (server shutdown — reconnect with backoff), `1008` (protocol violation/timeout), `1011` (internal/provider error — reconnect with backoff), `1013` (overloaded/backpressure), `4001` (superseded by newer WS connection), `4003` (session revoked/logged out), `4009` (meeting not recording).
- An unexpected WebSocket disconnect while in `recording` transitions the meeting to `interrupted`; call `POST /api/v1/meetings/<id>/resume` and open a new WebSocket to continue.
