// Streams a real WAV file (16 kHz, mono, 16-bit PCM) to a recording meeting at real-time speed.
// Usage: node scripts/stream-audio.mjs <meetingId> <token> <file.wav> [ws://localhost:5000]
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import WebSocket from 'ws';

const [meetingId, token, file, base = 'ws://localhost:5000'] = process.argv.slice(2);
if (!meetingId || !token || !file) {
  console.error('Usage: node scripts/stream-audio.mjs <meetingId> <token> <file.wav> [baseUrl]');
  process.exit(1);
}

function readPcm(wav) {
  if (wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE') throw new Error('Not a WAV file');
  let format;
  for (let at = 12; at + 8 <= wav.length; ) {
    const id = wav.toString('ascii', at, at + 4);
    const size = wav.readUInt32LE(at + 4);
    const body = wav.subarray(at + 8, at + 8 + size);
    if (id === 'fmt ') format = { codec: body.readUInt16LE(0), channels: body.readUInt16LE(2), rate: body.readUInt32LE(4), bits: body.readUInt16LE(14) };
    if (id === 'data') {
      if (format?.codec !== 1 || format.channels !== 1 || format.rate !== 16000 || format.bits !== 16) {
        throw new Error(`Need 16 kHz mono 16-bit PCM, got ${JSON.stringify(format)}`);
      }
      return body.subarray(0, body.length - (body.length % 2));
    }
    at += 8 + size + (size % 2);
  }
  throw new Error('WAV file has no data chunk');
}

const pcm = readPcm(await readFile(file));
const socket = new WebSocket(`${base}/ws/meetings/${meetingId}`, ['vinxa.v1', `bearer.${token}`]);

socket.on('message', async (raw) => {
  const event = JSON.parse(raw.toString());
  console.log(JSON.stringify(event, (key, value) => (key === 'words' ? `${value.length} words` : value)));
  if (event.type === 'session.ready') {
    socket.send(JSON.stringify({ type: 'audio.start', format: { encoding: 'linear16', sampleRate: 16000, channels: 1 } }));
  }
  if (event.type === 'audio.started') {
    for (let at = 0; at < pcm.length && socket.readyState === WebSocket.OPEN; at += 3200) {
      socket.send(pcm.subarray(at, at + 3200));
      await delay(100);
    }
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'audio.stop' }));
  }
});
socket.on('close', (code, reason) => console.log(`closed ${code} ${reason}`));
socket.on('error', (error) => console.error(error.message));
