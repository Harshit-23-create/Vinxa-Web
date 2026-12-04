import { model, Schema, type InferSchemaType } from 'mongoose';

export const AUDIO_SOURCES = ['mic', 'tab', 'combined'] as const;
export type AudioSource = (typeof AUDIO_SOURCES)[number];

export const RECORDING_SESSION_STATUSES = ['active', 'paused', 'finalized', 'interrupted', 'failed'] as const;
export type RecordingSessionStatus = (typeof RECORDING_SESSION_STATUSES)[number];

const gapSchema = new Schema(
  {
    fromSeq: { type: Number, required: true, min: 0 },
    toSeq: { type: Number, required: true, min: 0 },
    atMs: { type: Number, required: true, min: 0 },
    reason: { type: String, required: true, maxlength: 200 },
  },
  { _id: false },
);

const recordingSessionSchema = new Schema(
  {
    meetingId: { type: Schema.Types.ObjectId, ref: 'Meeting', required: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    streamNumber: { type: Number, required: true, min: 1 },
    source: { type: String, enum: AUDIO_SOURCES, default: 'combined' },
    status: { type: String, enum: RECORDING_SESSION_STATUSES, required: true, default: 'active' },
    startedAt: { type: Date, required: true, default: () => new Date() },
    endedAt: { type: Date, default: null },
    timelineOffsetMs: { type: Number, required: true, default: 0, min: 0 },
    receivedBytes: { type: Number, default: 0, min: 0 },
    receivedFrames: { type: Number, default: 0, min: 0 },
    lastSeq: { type: Number, default: -1 },
    gaps: { type: [gapSchema], default: [] },
    failureReason: { type: String, default: null, maxlength: 500 },
  },
  { timestamps: true },
);

recordingSessionSchema.index({ meetingId: 1, streamNumber: 1 });
recordingSessionSchema.index({ status: 1, updatedAt: -1 });

export type RecordingSessionRecord = InferSchemaType<typeof recordingSessionSchema>;
export const RecordingSession = model('RecordingSession', recordingSessionSchema);
