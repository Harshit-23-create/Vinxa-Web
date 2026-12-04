import { model, Schema, type InferSchemaType } from 'mongoose';
import { AUDIO_SOURCES } from './RecordingSession';

const wordSchema = new Schema(
  {
    text: { type: String, required: true },
    startMs: { type: Number, required: true, min: 0 },
    endMs: { type: Number, required: true, min: 0 },
    confidence: { type: Number, required: true },
  },
  { _id: false },
);

const transcriptSegmentSchema = new Schema(
  {
    meetingId: { type: Schema.Types.ObjectId, ref: 'Meeting', required: true },
    // One per Deepgram connection. Speaker numbers are only comparable within a stream.
    streamNumber: { type: Number, required: true, min: 1 },
    source: { type: String, enum: AUDIO_SOURCES, default: 'combined' },
    speaker: { type: Number, default: null },
    speakerLabel: { type: String, default: null, trim: true, maxlength: 80 },
    text: { type: String, required: true, maxlength: 20_000 },
    startMs: { type: Number, required: true, min: 0 },
    endMs: { type: Number, required: true, min: 0 },
    confidence: { type: Number, required: true },
    words: { type: [wordSchema], default: [] },
  },
  { timestamps: true },
);

transcriptSegmentSchema.index({ meetingId: 1, streamNumber: 1, startMs: 1 }, { unique: true });
transcriptSegmentSchema.index({ meetingId: 1, startMs: 1, _id: 1 });
transcriptSegmentSchema.index({ meetingId: 1, speaker: 1, startMs: 1 });

export type TranscriptSegmentRecord = InferSchemaType<typeof transcriptSegmentSchema>;
export const TranscriptSegment = model('TranscriptSegment', transcriptSegmentSchema);
