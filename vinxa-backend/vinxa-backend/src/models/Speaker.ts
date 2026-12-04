import { model, Schema, type InferSchemaType } from 'mongoose';
import { AUDIO_SOURCES } from './RecordingSession';

const speakerSchema = new Schema(
  {
    meetingId: { type: Schema.Types.ObjectId, ref: 'Meeting', required: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    streamNumber: { type: Number, required: true, min: 1 },
    speakerNumber: { type: Number, required: true, min: 0 },
    source: { type: String, enum: AUDIO_SOURCES, default: 'combined' },
    label: { type: String, required: true, trim: true, maxlength: 80 },
    isCustomLabel: { type: Boolean, default: false },
    segmentCount: { type: Number, default: 0, min: 0 },
    totalDurationMs: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

speakerSchema.index({ meetingId: 1, streamNumber: 1, speakerNumber: 1 }, { unique: true });
speakerSchema.index({ meetingId: 1, createdAt: 1 });

export type SpeakerRecord = InferSchemaType<typeof speakerSchema>;
export const Speaker = model('Speaker', speakerSchema);
