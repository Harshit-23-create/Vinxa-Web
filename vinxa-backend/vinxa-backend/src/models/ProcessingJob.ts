import { model, Schema, type InferSchemaType } from 'mongoose';

export const JOB_STATUSES = ['queued', 'processing', 'completed', 'failed'] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

const processingJobSchema = new Schema(
  {
    meetingId: { type: Schema.Types.ObjectId, ref: 'Meeting', required: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['intelligence'], required: true, default: 'intelligence' },
    status: { type: String, enum: JOB_STATUSES, required: true, default: 'queued' },
    attempts: { type: Number, default: 0, min: 0 },
    maxAttempts: { type: Number, default: 3, min: 1 },
    preserveUserEdits: { type: Boolean, default: true },
    error: { type: String, default: null, maxlength: 500 },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

processingJobSchema.index({ status: 1, updatedAt: 1 });
processingJobSchema.index({ meetingId: 1, type: 1, createdAt: -1 });

export type ProcessingJobRecord = InferSchemaType<typeof processingJobSchema>;
export const ProcessingJob = model('ProcessingJob', processingJobSchema);
