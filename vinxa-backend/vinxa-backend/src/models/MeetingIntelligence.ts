import { model, Schema, type InferSchemaType } from 'mongoose';

export const INTELLIGENCE_STATUSES = ['pending', 'processing', 'partial', 'completed', 'failed'] as const;
export type IntelligenceStatus = (typeof INTELLIGENCE_STATUSES)[number];

const evidenceSchema = new Schema(
  {
    segmentId: { type: Schema.Types.ObjectId, ref: 'TranscriptSegment', required: true },
    startMs: { type: Number, required: true, min: 0 },
    endMs: { type: Number, required: true, min: 0 },
    excerpt: { type: String, required: true },
  },
  { _id: false },
);

const itemSchema = new Schema(
  {
    text: { type: String, required: true },
    owner: { type: String, default: null },
    deadline: { type: String, default: null },
    evidence: { type: [evidenceSchema], default: [] },
  },
  { _id: false },
);

const suggestionSchema = new Schema(
  {
    text: { type: String, required: true },
    evidence: { type: [evidenceSchema], default: [] },
  },
  { _id: false },
);

const versionSnapshotSchema = new Schema(
  {
    version: { type: Number, required: true, min: 1 },
    summary: { type: String, default: '' },
    keyPoints: { type: [String], default: [] },
    highlights: { type: [String], default: [] },
    decisions: { type: [itemSchema], default: [] },
    actions: { type: [itemSchema], default: [] },
    suggestions: { type: [suggestionSchema], default: [] },
    unresolvedQuestions: { type: [String], default: [] },
    editedByUser: { type: Boolean, default: false },
    createdAt: { type: Date, default: () => new Date() },
  },
  { _id: false },
);

const meetingIntelligenceSchema = new Schema(
  {
    meetingId: { type: Schema.Types.ObjectId, ref: 'Meeting', required: true, unique: true },
    status: { type: String, enum: INTELLIGENCE_STATUSES, default: 'completed' },
    summary: { type: String, default: '' },
    keyPoints: { type: [String], default: [] },
    highlights: { type: [String], default: [] },
    decisions: { type: [itemSchema], default: [] },
    actions: { type: [itemSchema], default: [] },
    suggestions: { type: [suggestionSchema], default: [] },
    unresolvedQuestions: { type: [String], default: [] },
    userNotes: { type: String, default: '' },
    userEditedFields: { type: [String], default: [] },
    version: { type: Number, default: 1, min: 1 },
    versions: { type: [versionSnapshotSchema], default: [] },
    modelUsed: { type: String, default: null },
    generatedAt: { type: Date, default: null },
    editedAt: { type: Date, default: null },
    error: { type: String, default: null, maxlength: 500 },
  },
  { timestamps: true },
);

export type MeetingIntelligenceRecord = InferSchemaType<typeof meetingIntelligenceSchema>;
export const MeetingIntelligence = model('MeetingIntelligence', meetingIntelligenceSchema);
