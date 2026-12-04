import { isValidObjectId } from 'mongoose';
import { Meeting } from '../models/Meeting';
import type { AudioSource } from '../models/RecordingSession';
import { Speaker, type SpeakerRecord } from '../models/Speaker';
import { TranscriptSegment } from '../models/TranscriptSegment';
import { AppError } from '../utils/errors';

export function toSpeakerResponse(speaker: SpeakerRecord & { _id: unknown }) {
  return {
    id: String(speaker._id),
    meetingId: String(speaker.meetingId),
    streamNumber: speaker.streamNumber,
    speakerNumber: speaker.speakerNumber,
    source: speaker.source,
    label: speaker.label,
    isCustomLabel: speaker.isCustomLabel,
    segmentCount: speaker.segmentCount,
    totalDurationMs: speaker.totalDurationMs,
    createdAt: speaker.createdAt,
    updatedAt: speaker.updatedAt,
  };
}

export async function recordSpeakerObservation(params: {
  meetingId: string;
  ownerId: string;
  streamNumber: number;
  speakerNumber: number | null;
  source: AudioSource;
  durationMs: number;
}) {
  if (params.speakerNumber === null || params.speakerNumber < 0) return null;

  const existing = await Speaker.findOne({
    meetingId: params.meetingId,
    streamNumber: params.streamNumber,
    speakerNumber: params.speakerNumber,
  });

  const isNew = !existing;
  const defaultLabel = `Speaker ${params.speakerNumber + 1}`;
  const speaker = await Speaker.findOneAndUpdate(
    {
      meetingId: params.meetingId,
      streamNumber: params.streamNumber,
      speakerNumber: params.speakerNumber,
    },
    {
      $setOnInsert: {
        meetingId: params.meetingId,
        ownerId: params.ownerId,
        streamNumber: params.streamNumber,
        speakerNumber: params.speakerNumber,
        source: params.source,
        label: defaultLabel,
        isCustomLabel: false,
      },
      $inc: {
        segmentCount: 1,
        totalDurationMs: Math.max(0, params.durationMs),
      },
    },
    { upsert: true, returnDocument: 'after', runValidators: true },
  );

  if (isNew) {
    const speakerCount = await Speaker.countDocuments({ meetingId: params.meetingId });
    await Meeting.updateOne({ _id: params.meetingId }, { $set: { speakerCount } });
  }

  return { speaker: toSpeakerResponse(speaker), isNew };
}

export async function listSpeakers(meetingId: string, ownerId: string) {
  const speakers = await Speaker.find({ meetingId, ownerId }).sort({ streamNumber: 1, speakerNumber: 1 });
  return { speakers: speakers.map(toSpeakerResponse) };
}

export async function renameSpeaker(meetingId: string, ownerId: string, speakerId: string, label: string) {
  if (!isValidObjectId(speakerId)) {
    throw new AppError(404, 'SPEAKER_NOT_FOUND', 'Speaker not found');
  }
  const speaker = await Speaker.findOneAndUpdate(
    { _id: speakerId, meetingId, ownerId },
    { $set: { label, isCustomLabel: true } },
    { returnDocument: 'after', runValidators: true },
  );
  if (!speaker) throw new AppError(404, 'SPEAKER_NOT_FOUND', 'Speaker not found');

  await TranscriptSegment.updateMany(
    { meetingId, streamNumber: speaker.streamNumber, speaker: speaker.speakerNumber },
    { $set: { speakerLabel: label } },
  );

  return { speaker: toSpeakerResponse(speaker) };
}
