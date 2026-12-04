import { model, Schema, type InferSchemaType } from 'mongoose';

export const MEETING_STATUSES = [
  'created',
  'recording',
  'paused',
  'finalizing',
  'processing',
  'completed',
  'interrupted',
  'failed',
] as const;
export type MeetingStatus = (typeof MEETING_STATUSES)[number];

export const RECORDING_MODES = ['mic', 'tab', 'combined'] as const;
export type RecordingMode = (typeof RECORDING_MODES)[number];

const sourceStateSchema = new Schema(
  {
    active: { type: Boolean, default: true },
    muted: { type: Boolean, default: false },
  },
  { _id: false },
);

const meetingSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    agenda: { type: String, default: '', trim: true, maxlength: 2000 },
    language: { type: String, default: 'en', trim: true, maxlength: 20 },
    recordingMode: { type: String, enum: RECORDING_MODES, default: 'mic' },
    status: { type: String, enum: MEETING_STATUSES, required: true, default: 'created' },
    consentConfirmedAt: { type: Date, default: null },
    startedAt: { type: Date, default: null },
    currentSegmentStartedAt: { type: Date, default: null },
    pausedAt: { type: Date, default: null },
    interruptedAt: { type: Date, default: null },
    interruptionReason: { type: String, default: null, maxlength: 500 },
    endedAt: { type: Date, default: null },
    durationMs: { type: Number, default: 0, min: 0 },
    activeDurationMs: { type: Number, default: 0, min: 0 },
    streamCount: { type: Number, default: 0, min: 0 },
    speakerCount: { type: Number, default: 0, min: 0 },
    hasTranscript: { type: Boolean, default: false },
    hasNotes: { type: Boolean, default: false },
    lastAudioAt: { type: Date, default: null },
    audioSources: {
      type: new Schema(
        {
          mic: { type: sourceStateSchema, default: () => ({ active: true, muted: false }) },
          tab: { type: sourceStateSchema, default: () => ({ active: false, muted: false }) },
        },
        { _id: false },
      ),
      default: () => ({ mic: { active: true, muted: false }, tab: { active: false, muted: false } }),
    },
    failureReason: { type: String, default: null, maxlength: 500 },
  },
  { timestamps: true },
);

meetingSchema.index({ ownerId: 1, createdAt: -1 });
meetingSchema.index({ ownerId: 1, status: 1, createdAt: -1 });
meetingSchema.index({ ownerId: 1, endedAt: -1 });
meetingSchema.index({ status: 1, updatedAt: -1 });

export type MeetingRecord = InferSchemaType<typeof meetingSchema>;
export const Meeting = model('Meeting', meetingSchema);
