import { isValidObjectId } from 'mongoose';
import { env } from '../config/env';
import { ActionItem } from '../models/ActionItem';
import { Highlight } from '../models/Highlight';
import { Meeting, type MeetingRecord, type MeetingStatus } from '../models/Meeting';
import { MeetingIntelligence } from '../models/MeetingIntelligence';
import { ProcessingJob } from '../models/ProcessingJob';
import { RecordingSession } from '../models/RecordingSession';
import { Speaker } from '../models/Speaker';
import { TranscriptSegment } from '../models/TranscriptSegment';
import type {
  CreateMeetingInput,
  ListMeetingsQuery,
  SourceControlInput,
  StartRecordingInput,
  UpdateMeetingInput,
} from '../modules/meeting.schema';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import { CLOSE } from '../websocket/protocol';
import { emitToMeetingStreams, endMeetingStreams, pauseMeetingStreams } from '../websocket/registry';
import { processMeeting } from './intelligence.service';

type StoredMeeting = MeetingRecord & { _id: unknown };

const notFound = () => new AppError(404, 'MEETING_NOT_FOUND', 'Meeting not found');

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function currentDurationMs(meeting: StoredMeeting) {
  const base = meeting.activeDurationMs || meeting.durationMs || 0;
  if (meeting.status === 'recording') {
    const segStart = meeting.currentSegmentStartedAt ?? meeting.startedAt;
    if (segStart) return base + Math.max(0, Date.now() - segStart.getTime());
  }
  return base;
}

export function toMeetingResponse(meeting: StoredMeeting) {
  return {
    id: String(meeting._id),
    title: meeting.title,
    agenda: meeting.agenda ?? '',
    language: meeting.language ?? env.DEEPGRAM_LANGUAGE,
    recordingMode: meeting.recordingMode ?? 'mic',
    status: meeting.status,
    consentConfirmedAt: meeting.consentConfirmedAt ?? null,
    startedAt: meeting.startedAt ?? null,
    pausedAt: meeting.pausedAt ?? null,
    interruptedAt: meeting.interruptedAt ?? null,
    interruptionReason: meeting.interruptionReason ?? null,
    endedAt: meeting.endedAt ?? null,
    durationMs: currentDurationMs(meeting),
    activeDurationMs: meeting.activeDurationMs ?? 0,
    streamCount: meeting.streamCount ?? 0,
    speakerCount: meeting.speakerCount ?? 0,
    hasTranscript: Boolean(meeting.hasTranscript),
    hasNotes: Boolean(meeting.hasNotes),
    audioSources: {
      mic: {
        active: Boolean(meeting.audioSources?.mic?.active ?? true),
        muted: Boolean(meeting.audioSources?.mic?.muted ?? false),
      },
      tab: {
        active: Boolean(meeting.audioSources?.tab?.active ?? false),
        muted: Boolean(meeting.audioSources?.tab?.muted ?? false),
      },
    },
    failureReason: meeting.failureReason ?? null,
    createdAt: meeting.createdAt,
    updatedAt: meeting.updatedAt,
  };
}

// Missing and foreign meetings both return 404 so that IDs cannot be probed.
export async function getOwnedMeeting(meetingId: string, ownerId: string) {
  if (!isValidObjectId(meetingId)) throw notFound();
  const meeting = await Meeting.findOne({ _id: meetingId, ownerId });
  if (!meeting) throw notFound();
  return meeting;
}

export async function createMeeting(ownerId: string, input: CreateMeetingInput) {
  const recordingMode = input.recordingMode ?? 'mic';
  const audioSources = {
    mic: { active: recordingMode === 'mic' || recordingMode === 'combined', muted: false },
    tab: { active: recordingMode === 'tab' || recordingMode === 'combined', muted: false },
  };
  const meeting = await Meeting.create({
    ownerId,
    title: input.title,
    agenda: input.agenda ?? '',
    language: input.language ?? env.DEEPGRAM_LANGUAGE,
    recordingMode,
    audioSources,
  });
  return toMeetingResponse(meeting);
}

export async function listMeetings(
  ownerId: string,
  { page, limit, q, status, from, to, sortBy, sortOrder }: ListMeetingsQuery,
) {
  const filter: Record<string, unknown> = { ownerId };
  if (status) filter.status = status;
  if (q) filter.title = new RegExp(escapeRegex(q), 'i');
  if (from || to) {
    filter.createdAt = {
      ...(from ? { $gte: from } : {}),
      ...(to ? { $lte: to } : {}),
    };
  }
  const sortDirection = sortOrder === 'asc' ? 1 : -1;
  const sort: Record<string, 1 | -1> = { [sortBy]: sortDirection, _id: sortDirection };

  const [meetings, total] = await Promise.all([
    Meeting.find(filter).sort(sort).skip((page - 1) * limit).limit(limit),
    Meeting.countDocuments(filter),
  ]);
  return {
    meetings: meetings.map(toMeetingResponse),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function getMeetingDetail(meetingId: string, ownerId: string) {
  const meeting = await getOwnedMeeting(meetingId, ownerId);
  const [sessions, speakersCount, highlightsCount, actionItemsCount] = await Promise.all([
    RecordingSession.find({ meetingId, ownerId }).sort({ streamNumber: 1 }).lean(),
    Speaker.countDocuments({ meetingId, ownerId }),
    Highlight.countDocuments({ meetingId, ownerId }),
    ActionItem.countDocuments({ meetingId, ownerId }),
  ]);

  return {
    meeting: toMeetingResponse(meeting),
    metadata: {
      speakersCount,
      highlightsCount,
      actionItemsCount,
      recordingSessions: sessions.map((s) => ({
        streamNumber: s.streamNumber,
        source: s.source,
        status: s.status,
        startedAt: s.startedAt,
        endedAt: s.endedAt,
        timelineOffsetMs: s.timelineOffsetMs,
        receivedBytes: s.receivedBytes,
        gaps: s.gaps ?? [],
      })),
    },
  };
}

export async function renameMeeting(meetingId: string, ownerId: string, input: UpdateMeetingInput) {
  const meeting = await getOwnedMeeting(meetingId, ownerId);
  if (input.title !== undefined) meeting.title = input.title;
  if (input.agenda !== undefined) meeting.agenda = input.agenda;
  if (input.language !== undefined) meeting.language = input.language;
  await meeting.save();
  return toMeetingResponse(meeting);
}

export async function deleteMeeting(meetingId: string, ownerId: string) {
  await getOwnedMeeting(meetingId, ownerId);
  const { deletedCount } = await Meeting.deleteOne({
    _id: meetingId,
    ownerId,
    status: { $nin: ['recording', 'finalizing'] },
  });
  if (!deletedCount) {
    throw new AppError(409, 'MEETING_RECORDING', 'Stop the recording before deleting this meeting');
  }
  await endMeetingStreams(meetingId, CLOSE.NORMAL, 'Meeting deleted');
  await Promise.all([
    RecordingSession.deleteMany({ meetingId }),
    TranscriptSegment.deleteMany({ meetingId }),
    Speaker.deleteMany({ meetingId }),
    Highlight.deleteMany({ meetingId }),
    MeetingIntelligence.deleteMany({ meetingId }),
    ActionItem.deleteMany({ meetingId }),
    ProcessingJob.deleteMany({ meetingId }),
  ]);
}

async function transition(
  meetingId: string,
  ownerId: string,
  from: MeetingStatus | MeetingStatus[],
  update: Parameters<typeof Meeting.findOneAndUpdate>[1],
) {
  await getOwnedMeeting(meetingId, ownerId);
  const statusFilter = Array.isArray(from) ? { $in: from } : from;
  const meeting = await Meeting.findOneAndUpdate({ _id: meetingId, ownerId, status: statusFilter }, update, {
    returnDocument: 'after',
    updatePipeline: Array.isArray(update),
  });
  if (!meeting) {
    const allowed = Array.isArray(from) ? from.join(' or ') : from;
    throw new AppError(409, 'INVALID_MEETING_STATE', `Meeting must be in "${allowed}" state`);
  }
  return toMeetingResponse(meeting);
}

export function startRecording(meetingId: string, ownerId: string, input: StartRecordingInput) {
  const now = new Date();
  const update: Record<string, unknown> = {
    status: 'recording',
    startedAt: now,
    currentSegmentStartedAt: now,
    consentConfirmedAt: now,
    pausedAt: null,
    interruptedAt: null,
    interruptionReason: null,
  };
  if (input.recordingMode) {
    update.recordingMode = input.recordingMode;
    update.audioSources = {
      mic: { active: input.recordingMode === 'mic' || input.recordingMode === 'combined', muted: false },
      tab: { active: input.recordingMode === 'tab' || input.recordingMode === 'combined', muted: false },
    };
  }
  if (input.language) update.language = input.language;

  return transition(meetingId, ownerId, 'created', { $set: update });
}

export async function pauseRecording(meetingId: string, ownerId: string) {
  const now = new Date();
  const meeting = await transition(meetingId, ownerId, 'recording', [
    {
      $set: {
        status: 'paused',
        pausedAt: now,
        activeDurationMs: {
          $add: [
            { $ifNull: ['$activeDurationMs', 0] },
            {
              $cond: [
                { $ne: [{ $ifNull: ['$currentSegmentStartedAt', '$startedAt'] }, null] },
                { $max: [0, { $subtract: [now, { $ifNull: ['$currentSegmentStartedAt', '$startedAt'] }] }] },
                0,
              ],
            },
          ],
        },
        currentSegmentStartedAt: null,
        updatedAt: now,
      },
    },
    { $set: { durationMs: '$activeDurationMs' } },
  ]);
  await pauseMeetingStreams(meetingId);
  return meeting;
}

export async function resumeRecording(meetingId: string, ownerId: string) {
  const existing = await getOwnedMeeting(meetingId, ownerId);
  const wasInterrupted = existing.status === 'interrupted';
  const lastEventAt = existing.interruptedAt ?? existing.pausedAt;
  const now = new Date();
  const gapSinceLastEventMs = lastEventAt ? Math.max(0, now.getTime() - lastEventAt.getTime()) : 0;

  const meeting = await transition(meetingId, ownerId, ['paused', 'interrupted'], {
    $set: {
      status: 'recording',
      currentSegmentStartedAt: now,
      pausedAt: null,
      interruptedAt: null,
      interruptionReason: null,
    },
  });

  return {
    ...meeting,
    recoveredFromInterruption: wasInterrupted,
    gapSinceLastEventMs,
  };
}

export async function stopRecording(meetingId: string, ownerId: string) {
  const now = new Date();
  await transition(meetingId, ownerId, ['recording', 'paused', 'interrupted'], [
    {
      $set: {
        status: 'finalizing',
        endedAt: now,
        pausedAt: null,
        interruptedAt: null,
        activeDurationMs: {
          $add: [
            { $ifNull: ['$activeDurationMs', 0] },
            {
              $cond: [
                {
                  $and: [
                    { $eq: ['$status', 'recording'] },
                    { $ne: [{ $ifNull: ['$currentSegmentStartedAt', '$startedAt'] }, null] },
                  ],
                },
                { $max: [0, { $subtract: [now, { $ifNull: ['$currentSegmentStartedAt', '$startedAt'] }] }] },
                0,
              ],
            },
          ],
        },
        currentSegmentStartedAt: null,
        updatedAt: now,
      },
    },
    { $set: { durationMs: '$activeDurationMs' } },
  ]);

  emitToMeetingStreams(meetingId, { type: 'meeting.status', status: 'finalizing' });

  // Responds only after any live audio stream has been flushed.
  await endMeetingStreams(meetingId, CLOSE.NORMAL, 'Recording stopped');

  const processing = await Meeting.findOneAndUpdate(
    { _id: meetingId, ownerId, status: 'finalizing' },
    { $set: { status: 'processing' } },
    { returnDocument: 'after' },
  );
  if (!processing) {
    throw new AppError(409, 'INVALID_MEETING_STATE', 'Meeting state changed during finalization');
  }

  const job = await ProcessingJob.create({
    meetingId,
    ownerId,
    type: 'intelligence',
    status: 'queued',
    preserveUserEdits: true,
  });

  // Run asynchronously so stop requests do not wait for Gemini latency.
  void processMeeting(meetingId, { jobId: String(job._id), preserveUserEdits: true }).catch((error) => {
    logger.error('Meeting intelligence failed', { meetingId, error });
  });

  return toMeetingResponse(processing);
}

export async function markMeetingInterrupted(meetingId: string, ownerId: string, reason: string) {
  const now = new Date();
  const updated = await Meeting.findOneAndUpdate(
    { _id: meetingId, ownerId, status: 'recording' },
    [
      {
        $set: {
          status: 'interrupted',
          interruptedAt: now,
          interruptionReason: reason.slice(0, 500),
          activeDurationMs: {
            $add: [
              { $ifNull: ['$activeDurationMs', 0] },
              {
                $cond: [
                  { $ne: [{ $ifNull: ['$currentSegmentStartedAt', '$startedAt'] }, null] },
                  { $max: [0, { $subtract: [now, { $ifNull: ['$currentSegmentStartedAt', '$startedAt'] }] }] },
                  0,
                ],
              },
            ],
          },
          currentSegmentStartedAt: null,
          updatedAt: now,
        },
      },
      { $set: { durationMs: '$activeDurationMs' } },
    ],
    { returnDocument: 'after', updatePipeline: true },
  );

  if (updated) {
    await RecordingSession.updateMany(
      { meetingId, status: 'active' },
      { $set: { status: 'interrupted', endedAt: now, failureReason: reason.slice(0, 500) } },
    );
  }
  return updated ? toMeetingResponse(updated) : null;
}

export async function updateAudioSources(meetingId: string, ownerId: string, input: SourceControlInput) {
  await getOwnedMeeting(meetingId, ownerId);
  const setFields: Record<string, unknown> = {};
  if (input.muted !== undefined) setFields[`audioSources.${input.source}.muted`] = input.muted;
  if (input.active !== undefined) setFields[`audioSources.${input.source}.active`] = input.active;

  const updated = await Meeting.findOneAndUpdate(
    { _id: meetingId, ownerId },
    { $set: setFields },
    { returnDocument: 'after' },
  );
  if (!updated) throw notFound();

  const sourceState = updated.audioSources?.[input.source];
  emitToMeetingStreams(meetingId, {
    type: 'source.updated',
    source: input.source,
    active: Boolean(sourceState?.active),
    muted: Boolean(sourceState?.muted),
  });

  return toMeetingResponse(updated);
}

export async function getStatus(meetingId: string, ownerId: string) {
  const meeting = toMeetingResponse(await getOwnedMeeting(meetingId, ownerId));
  return {
    id: meeting.id,
    status: meeting.status,
    recordingMode: meeting.recordingMode,
    language: meeting.language,
    startedAt: meeting.startedAt,
    pausedAt: meeting.pausedAt,
    interruptedAt: meeting.interruptedAt,
    interruptionReason: meeting.interruptionReason,
    endedAt: meeting.endedAt,
    durationMs: meeting.durationMs,
    activeDurationMs: meeting.activeDurationMs,
    speakerCount: meeting.speakerCount,
    hasTranscript: meeting.hasTranscript,
    hasNotes: meeting.hasNotes,
    audioSources: meeting.audioSources,
    failureReason: meeting.failureReason,
  };
}

export async function recoverInterruptedOnStartup() {
  const now = new Date();
  const orphaned = await Meeting.updateMany(
    { status: { $in: ['recording', 'finalizing'] } },
    [
      {
        $set: {
          status: 'interrupted',
          interruptedAt: now,
          interruptionReason: 'Server restarted during active recording',
          activeDurationMs: {
            $add: [
              { $ifNull: ['$activeDurationMs', 0] },
              {
                $cond: [
                  { $ne: [{ $ifNull: ['$currentSegmentStartedAt', '$startedAt'] }, null] },
                  { $max: [0, { $subtract: [now, { $ifNull: ['$currentSegmentStartedAt', '$startedAt'] }] }] },
                  0,
                ],
              },
            ],
          },
          currentSegmentStartedAt: null,
          updatedAt: now,
        },
      },
      { $set: { durationMs: '$activeDurationMs' } },
    ],
    { updatePipeline: true },
  );

  if (orphaned.modifiedCount > 0) {
    await RecordingSession.updateMany(
      { status: 'active' },
      { $set: { status: 'interrupted', endedAt: now, failureReason: 'Server restarted' } },
    );
    logger.warn('Recovered interrupted recordings on startup', { count: orphaned.modifiedCount });
  }

  const staleProcessing = await Meeting.find({ status: 'processing' }).select('_id ownerId').limit(20).lean();
  for (const m of staleProcessing) {
    const meetingId = String(m._id);
    const job = await ProcessingJob.create({
      meetingId,
      ownerId: m.ownerId,
      type: 'intelligence',
      status: 'queued',
      preserveUserEdits: true,
    });
    void processMeeting(meetingId, { jobId: String(job._id), preserveUserEdits: true }).catch((error) => {
      logger.error('Startup intelligence recovery failed', { meetingId, error });
    });
  }
}
