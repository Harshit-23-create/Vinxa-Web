import { isValidObjectId } from 'mongoose';
import { ActionItem, type ActionItemRecord } from '../models/ActionItem';
import type {
  CreateActionItemInput,
  ListActionItemsQuery,
  UpdateActionItemInput,
} from '../modules/intelligence.schema';
import { AppError } from '../utils/errors';

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function parseDueDate(deadline: string | null | undefined): Date | null {
  if (!deadline) return null;
  const trimmed = deadline.trim();
  if (!trimmed) return null;
  // Parse explicit ISO or standard calendar dates safely without guessing vague phrases.
  if (/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(trimmed) || /^[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}$/.test(trimmed)) {
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

export function toActionItemResponse(item: ActionItemRecord & { _id: unknown }) {
  return {
    id: String(item._id),
    meetingId: String(item.meetingId),
    text: item.text,
    owner: item.owner ?? null,
    deadline: item.deadline ?? null,
    dueDate: item.dueDate ?? null,
    status: item.status,
    priority: item.priority,
    evidence: item.evidence.map((e) => ({
      segmentId: String(e.segmentId),
      startMs: e.startMs,
      endMs: e.endMs,
      excerpt: e.excerpt,
    })),
    source: item.source,
    editedByUser: item.editedByUser,
    completedAt: item.completedAt ?? null,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

export async function syncActionItemsFromIntelligence(
  meetingId: string,
  ownerId: string,
  actions: Array<{
    text: string;
    owner: string | null;
    deadline: string | null;
    evidence: Array<{ segmentId: string; startMs: number; endMs: number; excerpt: string }>;
  }>,
) {
  const existing = await ActionItem.find({ meetingId, ownerId });
  const existingByNorm = new Map(existing.map((item) => [item.text.trim().toLowerCase(), item]));

  // Remove stale unedited AI items that are no longer in regenerated output.
  const incomingNorms = new Set(actions.map((a) => a.text.trim().toLowerCase()));
  const staleIds = existing
    .filter((item) => item.source === 'ai' && !item.editedByUser && !incomingNorms.has(item.text.trim().toLowerCase()))
    .map((item) => item._id);
  if (staleIds.length) {
    await ActionItem.deleteMany({ _id: { $in: staleIds } });
  }

  for (const action of actions) {
    const norm = action.text.trim().toLowerCase();
    const match = existingByNorm.get(norm);
    if (match) {
      if (!match.editedByUser) {
        match.owner = action.owner ?? null;
        match.deadline = action.deadline ?? null;
        match.dueDate = parseDueDate(action.deadline);
        match.evidence = action.evidence as unknown as typeof match.evidence;
        await match.save();
      }
      continue;
    }

    await ActionItem.create({
      meetingId,
      ownerId,
      text: action.text,
      owner: action.owner ?? null,
      deadline: action.deadline ?? null,
      dueDate: parseDueDate(action.deadline),
      status: 'pending',
      priority: 'medium',
      evidence: action.evidence,
      source: 'ai',
      editedByUser: false,
    });
  }
}

export async function listMeetingActionItems(meetingId: string, ownerId: string) {
  const items = await ActionItem.find({ meetingId, ownerId }).sort({ createdAt: 1, _id: 1 });
  return { actionItems: items.map(toActionItemResponse) };
}

export async function listUserActionItems(ownerId: string, query: ListActionItemsQuery) {
  const now = new Date();
  const filter: Record<string, unknown> = { ownerId };
  if (query.status) filter.status = query.status;
  if (query.priority) filter.priority = query.priority;
  if (query.meetingId) filter.meetingId = query.meetingId;
  if (query.q) filter.text = new RegExp(escapeRegex(query.q), 'i');
  if (query.overdue === 'true') {
    filter.status = { $in: ['pending', 'in_progress'] };
    filter.dueDate = { $ne: null, $lt: now };
  } else if (query.upcomingDays !== undefined) {
    const until = new Date(now.getTime() + query.upcomingDays * 86_400_000);
    filter.status = { $in: ['pending', 'in_progress'] };
    filter.dueDate = { $gte: now, $lte: until };
  }

  const [items, total] = await Promise.all([
    ActionItem.find(filter)
      .sort({ dueDate: 1, createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    ActionItem.countDocuments(filter),
  ]);

  return {
    actionItems: items.map(toActionItemResponse),
    pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) },
  };
}

export async function createActionItem(meetingId: string, ownerId: string, input: CreateActionItemInput) {
  const dueDate = input.dueDate !== undefined ? input.dueDate : parseDueDate(input.deadline);
  const item = await ActionItem.create({
    meetingId,
    ownerId,
    text: input.text,
    owner: input.owner ?? null,
    deadline: input.deadline ?? null,
    dueDate,
    status: input.status ?? 'pending',
    priority: input.priority ?? 'medium',
    evidence: [],
    source: 'user',
    editedByUser: true,
    completedAt: input.status === 'completed' ? new Date() : null,
  });
  return { actionItem: toActionItemResponse(item) };
}

export async function updateActionItem(
  ownerId: string,
  actionId: string,
  input: UpdateActionItemInput,
  meetingId?: string,
) {
  if (!isValidObjectId(actionId)) {
    throw new AppError(404, 'ACTION_ITEM_NOT_FOUND', 'Action item not found');
  }
  const filter: Record<string, unknown> = { _id: actionId, ownerId };
  if (meetingId) filter.meetingId = meetingId;

  const update: Record<string, unknown> = { ...input, editedByUser: true };
  if (input.deadline !== undefined && input.dueDate === undefined) {
    update.dueDate = parseDueDate(input.deadline);
  }
  if (input.status === 'completed') {
    update.completedAt = new Date();
  } else if (input.status) {
    update.completedAt = null;
  }

  const item = await ActionItem.findOneAndUpdate(filter, { $set: update }, { returnDocument: 'after', runValidators: true });
  if (!item) throw new AppError(404, 'ACTION_ITEM_NOT_FOUND', 'Action item not found');
  return { actionItem: toActionItemResponse(item) };
}

export async function deleteActionItem(ownerId: string, actionId: string, meetingId?: string) {
  if (!isValidObjectId(actionId)) {
    throw new AppError(404, 'ACTION_ITEM_NOT_FOUND', 'Action item not found');
  }
  const filter: Record<string, unknown> = { _id: actionId, ownerId };
  if (meetingId) filter.meetingId = meetingId;

  const { deletedCount } = await ActionItem.deleteOne(filter);
  if (!deletedCount) throw new AppError(404, 'ACTION_ITEM_NOT_FOUND', 'Action item not found');
}
