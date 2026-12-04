import { model, Schema, type InferSchemaType } from 'mongoose';

export const ACTION_ITEM_STATUSES = ['pending', 'in_progress', 'completed', 'cancelled'] as const;
export type ActionItemStatus = (typeof ACTION_ITEM_STATUSES)[number];

export const ACTION_ITEM_PRIORITIES = ['low', 'medium', 'high'] as const;
export type ActionItemPriority = (typeof ACTION_ITEM_PRIORITIES)[number];

const evidenceSchema = new Schema(
  {
    segmentId: { type: Schema.Types.ObjectId, ref: 'TranscriptSegment', required: true },
    startMs: { type: Number, required: true, min: 0 },
    endMs: { type: Number, required: true, min: 0 },
    excerpt: { type: String, required: true },
  },
  { _id: false },
);

const actionItemSchema = new Schema(
  {
    meetingId: { type: Schema.Types.ObjectId, ref: 'Meeting', required: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, trim: true, maxlength: 1000 },
    owner: { type: String, default: null, trim: true, maxlength: 120 },
    deadline: { type: String, default: null, trim: true, maxlength: 120 },
    dueDate: { type: Date, default: null },
    status: { type: String, enum: ACTION_ITEM_STATUSES, required: true, default: 'pending' },
    priority: { type: String, enum: ACTION_ITEM_PRIORITIES, required: true, default: 'medium' },
    evidence: { type: [evidenceSchema], default: [] },
    source: { type: String, enum: ['ai', 'user'], default: 'ai' },
    editedByUser: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

actionItemSchema.index({ ownerId: 1, status: 1, dueDate: 1 });
actionItemSchema.index({ meetingId: 1, createdAt: 1 });

export type ActionItemRecord = InferSchemaType<typeof actionItemSchema>;
export const ActionItem = model('ActionItem', actionItemSchema);
