import { Meeting } from '../models/Meeting';
import type { AudioSource } from '../models/RecordingSession';
import { Speaker } from '../models/Speaker';
import { TranscriptSegment, type TranscriptSegmentRecord } from '../models/TranscriptSegment';
import type { ListTranscriptQuery } from '../modules/transcript.schema';
import { getOwnedMeeting } from './meeting.service';

export type NewSegment = {
  streamNumber: number;
  source: AudioSource;
  speaker: number | null;
  speakerLabel?: string | null;
  text: string;
  startMs: number;
  endMs: number;
  confidence: number;
  words: { text: string; startMs: number; endMs: number; confidence: number }[];
};

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function toSegmentResponse(segment: TranscriptSegmentRecord & { _id: unknown }) {
  return {
    id: String(segment._id),
    streamNumber: segment.streamNumber,
    source: segment.source ?? 'combined',
    speaker: segment.speaker,
    speakerLabel: segment.speakerLabel ?? (segment.speaker != null ? `Speaker ${segment.speaker + 1}` : null),
    text: segment.text,
    startMs: segment.startMs,
    endMs: segment.endMs,
    confidence: segment.confidence,
    words: segment.words.map(({ text, startMs, endMs, confidence }) => ({ text, startMs, endMs, confidence })),
  };
}

// Idempotent: a redelivered result matches the unique key and is not inserted twice.
export async function saveSegment(meetingId: string, segment: NewSegment) {
  const { streamNumber, startMs } = segment;

  let resolvedLabel = segment.speakerLabel ?? null;
  if (!resolvedLabel && segment.speaker !== null) {
    const existingSpeaker = await Speaker.findOne({
      meetingId,
      streamNumber,
      speakerNumber: segment.speaker,
    }).select('label');
    resolvedLabel = existingSpeaker?.label ?? `Speaker ${segment.speaker + 1}`;
  }

  const stored = await TranscriptSegment.findOneAndUpdate(
    { meetingId, streamNumber, startMs },
    { $setOnInsert: { ...segment, speakerLabel: resolvedLabel } },
    { upsert: true, returnDocument: 'after', runValidators: true },
  );

  await Meeting.updateOne(
    { _id: meetingId },
    { $set: { hasTranscript: true, lastAudioAt: new Date() } },
  );

  return toSegmentResponse(stored);
}

export async function listTranscript(
  meetingId: string,
  ownerId: string,
  { page, limit, q, speaker, source }: ListTranscriptQuery,
) {
  await getOwnedMeeting(meetingId, ownerId);
  const filter: Record<string, unknown> = { meetingId };
  if (q) filter.text = new RegExp(escapeRegex(q), 'i');
  if (speaker !== undefined) filter.speaker = speaker;
  if (source) filter.source = source;

  const [segments, total] = await Promise.all([
    TranscriptSegment.find(filter).sort({ startMs: 1, _id: 1 }).skip((page - 1) * limit).limit(limit),
    TranscriptSegment.countDocuments(filter),
  ]);
  return {
    segments: segments.map(toSegmentResponse),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}
