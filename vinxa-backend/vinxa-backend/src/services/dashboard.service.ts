import { Types } from 'mongoose';
import { ActionItem } from '../models/ActionItem';
import { Meeting } from '../models/Meeting';
import { MeetingIntelligence } from '../models/MeetingIntelligence';
import type { DashboardQuery } from '../modules/dashboard.schema';
import { toActionItemResponse } from './actionItem.service';
import { toMeetingResponse } from './meeting.service';

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function buildMeetingFilter(owner: Types.ObjectId, query: Partial<DashboardQuery>) {
  const filter: Record<string, unknown> = { ownerId: owner };
  if (query.status) filter.status = query.status;
  if (query.q) filter.title = new RegExp(escapeRegex(query.q), 'i');
  if (query.from || query.to) {
    filter.createdAt = {
      ...(query.from ? { $gte: query.from } : {}),
      ...(query.to ? { $lte: query.to } : {}),
    };
  }
  return filter;
}

export async function getDashboardStats(ownerId: string, query: Partial<DashboardQuery> = {}) {
  const owner = new Types.ObjectId(ownerId);
  const now = new Date();
  const nextWeek = new Date(now.getTime() + 7 * 86_400_000);
  const limit = query.limit ?? 5;
  const sortBy = query.sortBy ?? 'createdAt';
  const sortDir = query.sortOrder === 'asc' ? 1 : -1;
  const meetingFilter = buildMeetingFilter(owner, query);

  const [meetingAgg, recent, completed, actionAgg, upcomingItems, overdueItems, pendingItems] = await Promise.all([
    Meeting.aggregate([
      { $match: { ownerId: owner } },
      {
        $group: {
          _id: null,
          totalMeetings: { $sum: 1 },
          totalRecordedMs: { $sum: { $max: [{ $ifNull: ['$activeDurationMs', 0] }, { $ifNull: ['$durationMs', 0] }] } },
          completedMeetings: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          processingMeetings: { $sum: { $cond: [{ $in: ['$status', ['processing', 'finalizing']] }, 1, 0] } },
          failedMeetings: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } },
          interruptedMeetings: { $sum: { $cond: [{ $eq: ['$status', 'interrupted'] }, 1, 0] } },
          activeMeetings: { $sum: { $cond: [{ $in: ['$status', ['recording', 'paused']] }, 1, 0] } },
        },
      },
    ]),
    Meeting.find(meetingFilter).sort({ [sortBy]: sortDir, _id: sortDir }).limit(limit),
    Meeting.find({ ...meetingFilter, status: 'completed' }).select('_id title endedAt').sort({ endedAt: -1, _id: -1 }).limit(50),
    ActionItem.aggregate([
      { $match: { ownerId: owner } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          pending: { $sum: { $cond: [{ $in: ['$status', ['pending', 'in_progress']] }, 1, 0] } },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          overdue: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $in: ['$status', ['pending', 'in_progress']] },
                    { $ne: ['$dueDate', null] },
                    { $lt: ['$dueDate', now] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          upcoming: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $in: ['$status', ['pending', 'in_progress']] },
                    { $ne: ['$dueDate', null] },
                    { $gte: ['$dueDate', now] },
                    { $lte: ['$dueDate', nextWeek] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
    ActionItem.find({
      ownerId: owner,
      status: { $in: ['pending', 'in_progress'] },
      dueDate: { $gte: now, $lte: nextWeek },
    })
      .sort({ dueDate: 1 })
      .limit(10),
    ActionItem.find({
      ownerId: owner,
      status: { $in: ['pending', 'in_progress'] },
      dueDate: { $ne: null, $lt: now },
    })
      .sort({ dueDate: 1 })
      .limit(10),
    ActionItem.find({
      ownerId: owner,
      status: { $in: ['pending', 'in_progress'] },
    })
      .sort({ dueDate: 1, createdAt: -1 })
      .limit(10),
  ]);

  const ids = completed.map((m) => m._id);
  const notes = ids.length
    ? await MeetingIntelligence.find({ meetingId: { $in: ids } }).select('meetingId summary actions updatedAt').lean()
    : [];
  const noteMap = new Map(notes.map((n) => [String(n.meetingId), n]));
  const extractedCount = notes.reduce((count, note) => count + note.actions.length, 0);

  const stats = meetingAgg[0] ?? {
    totalMeetings: 0,
    totalRecordedMs: 0,
    completedMeetings: 0,
    processingMeetings: 0,
    failedMeetings: 0,
    interruptedMeetings: 0,
    activeMeetings: 0,
  };
  delete (stats as { _id?: unknown })._id;

  const actionStats = actionAgg[0] ?? { total: 0, pending: 0, completed: 0, overdue: 0, upcoming: 0 };
  delete (actionStats as { _id?: unknown })._id;

  return {
    ...stats,
    actionItemsSummary: actionStats,
    extractedActionItemsInRecentCompletedMeetings: extractedCount,
    recentMeetings: recent.map(toMeetingResponse),
    pendingActionItems: pendingItems.map(toActionItemResponse),
    upcomingActionItems: upcomingItems.map(toActionItemResponse),
    overdueActionItems: overdueItems.map(toActionItemResponse),
    recentSummaries: completed
      .flatMap((m) => {
        const n = noteMap.get(String(m._id));
        return n ? [{ meetingId: String(m._id), title: m.title, summary: n.summary, updatedAt: n.updatedAt }] : [];
      })
      .slice(0, limit),
  };
}

export async function getRecentMeetings(ownerId: string, query: Partial<DashboardQuery> = {}) {
  const owner = new Types.ObjectId(ownerId);
  const limit = query.limit ?? 10;
  const sortBy = query.sortBy ?? 'createdAt';
  const sortDir = query.sortOrder === 'asc' ? 1 : -1;
  const filter = buildMeetingFilter(owner, query);
  const meetings = await Meeting.find(filter).sort({ [sortBy]: sortDir, _id: sortDir }).limit(limit);
  return { meetings: meetings.map(toMeetingResponse) };
}
