import { isValidObjectId } from 'mongoose';
import { Highlight, type HighlightRecord } from '../models/Highlight';
import { TranscriptSegment } from '../models/TranscriptSegment';
import type { CreateHighlightInput, UpdateHighlightInput } from '../modules/meeting.schema';
import { AppError } from '../utils/errors';

export function toHighlightResponse(highlight: HighlightRecord & { _id: unknown }) {
  return {
    id: String(highlight._id),
    meetingId: String(highlight.meetingId),
    segmentId: highlight.segmentId ? String(highlight.segmentId) : null,
    timestampMs: highlight.timestampMs,
    title: highlight.title ?? '',
    note: highlight.note,
    tags: highlight.tags ?? [],
    createdBy: highlight.createdBy,
    createdAt: highlight.createdAt,
    updatedAt: highlight.updatedAt,
  };
}

export async function listHighlights(meetingId: string, ownerId: string) {
  const highlights = await Highlight.find({ meetingId, ownerId }).sort({ timestampMs: 1, _id: 1 });
  return { highlights: highlights.map(toHighlightResponse) };
}

export async function createHighlight(
  meetingId: string,
  ownerId: string,
  input: CreateHighlightInput,
  createdBy: 'user' | 'ai' = 'user',
) {
  if (input.segmentId) {
    const exists = await TranscriptSegment.exists({ _id: input.segmentId, meetingId });
    if (!exists) throw new AppError(404, 'SEGMENT_NOT_FOUND', 'Transcript segment not found for this meeting');
  }
  const highlight = await Highlight.create({
    meetingId,
    ownerId,
    segmentId: input.segmentId ?? null,
    timestampMs: input.timestampMs,
    title: input.title ?? '',
    note: input.note,
    tags: input.tags ?? [],
    createdBy,
  });
  return { highlight: toHighlightResponse(highlight) };
}

export async function updateHighlight(
  meetingId: string,
  ownerId: string,
  highlightId: string,
  input: UpdateHighlightInput,
) {
  if (!isValidObjectId(highlightId)) {
    throw new AppError(404, 'HIGHLIGHT_NOT_FOUND', 'Highlight not found');
  }
  const highlight = await Highlight.findOneAndUpdate(
    { _id: highlightId, meetingId, ownerId },
    { $set: input },
    { returnDocument: 'after', runValidators: true },
  );
  if (!highlight) throw new AppError(404, 'HIGHLIGHT_NOT_FOUND', 'Highlight not found');
  return { highlight: toHighlightResponse(highlight) };
}

export async function deleteHighlight(meetingId: string, ownerId: string, highlightId: string) {
  if (!isValidObjectId(highlightId)) {
    throw new AppError(404, 'HIGHLIGHT_NOT_FOUND', 'Highlight not found');
  }
  const { deletedCount } = await Highlight.deleteOne({ _id: highlightId, meetingId, ownerId });
  if (!deletedCount) throw new AppError(404, 'HIGHLIGHT_NOT_FOUND', 'Highlight not found');
}
