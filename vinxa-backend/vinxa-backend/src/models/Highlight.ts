import { model, Schema, type InferSchemaType } from 'mongoose';

const highlightSchema = new Schema(
  {
    meetingId: { type: Schema.Types.ObjectId, ref: 'Meeting', required: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    segmentId: { type: Schema.Types.ObjectId, ref: 'TranscriptSegment', default: null },
    timestampMs: { type: Number, required: true, min: 0 },
    title: { type: String, default: '', trim: true, maxlength: 160 },
    note: { type: String, required: true, trim: true, maxlength: 2000 },
    tags: { type: [String], default: [] },
    createdBy: { type: String, enum: ['user', 'ai'], default: 'user' },
  },
  { timestamps: true },
);

highlightSchema.index({ meetingId: 1, timestampMs: 1, _id: 1 });
highlightSchema.index({ ownerId: 1, createdAt: -1 });

export type HighlightRecord = InferSchemaType<typeof highlightSchema>;
export const Highlight = model('Highlight', highlightSchema);
