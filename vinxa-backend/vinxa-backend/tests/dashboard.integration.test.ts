import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearTestDatabase, ensureTestEnv, setupTestDatabase, teardownTestDatabase } from './helpers/db';

ensureTestEnv();

import { createApp } from '../src/app';
import { markShuttingDown, resetShuttingDown } from '../src/controllers/health.controller';
import { ActionItem } from '../src/models/ActionItem';
import { Meeting } from '../src/models/Meeting';
import { MeetingIntelligence } from '../src/models/MeetingIntelligence';

const app = createApp();

describe('dashboard and health/ready endpoints', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  }, 60_000);

  beforeEach(async () => {
    await clearTestDatabase();
    resetShuttingDown();
  });

  afterAll(async () => {
    resetShuttingDown();
    await teardownTestDatabase();
  });

  it('returns valid empty-state dashboard for new users and real aggregated stats for populated users', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Dash User',
      email: 'dash@example.com',
      password: 'Password123!',
    });
    const token = reg.body.token as string;
    const userId = reg.body.user.id as string;

    const emptyStats = await request(app).get('/api/v1/dashboard/stats').set('Authorization', `Bearer ${token}`);
    expect(emptyStats.status).toBe(200);
    expect(emptyStats.body).toMatchObject({
      totalMeetings: 0,
      totalRecordedMs: 0,
      completedMeetings: 0,
      processingMeetings: 0,
      failedMeetings: 0,
      interruptedMeetings: 0,
      recentMeetings: [],
      recentSummaries: [],
      actionItemsSummary: { total: 0, pending: 0, completed: 0, overdue: 0, upcoming: 0 },
    });

    const m1 = await Meeting.create({
      ownerId: userId,
      title: 'Completed Design Sync',
      status: 'completed',
      activeDurationMs: 120_000,
      durationMs: 120_000,
      endedAt: new Date(),
    });
    await Meeting.create({
      ownerId: userId,
      title: 'Failed Recording',
      status: 'failed',
      failureReason: 'Provider timeout',
    });
    await MeetingIntelligence.create({
      meetingId: m1._id,
      status: 'completed',
      summary: 'Design finalized.',
    });

    const now = Date.now();
    await ActionItem.create([
      {
        meetingId: m1._id,
        ownerId: userId,
        text: 'Overdue task',
        dueDate: new Date(now - 86_400_000),
        status: 'pending',
      },
      {
        meetingId: m1._id,
        ownerId: userId,
        text: 'Upcoming task',
        dueDate: new Date(now + 2 * 86_400_000),
        status: 'pending',
      },
      {
        meetingId: m1._id,
        ownerId: userId,
        text: 'Completed task',
        status: 'completed',
        completedAt: new Date(),
      },
    ]);

    const stats = await request(app).get('/api/v1/dashboard/stats').set('Authorization', `Bearer ${token}`);
    expect(stats.status).toBe(200);
    expect(stats.body.totalMeetings).toBe(2);
    expect(stats.body.totalRecordedMs).toBe(120_000);
    expect(stats.body.completedMeetings).toBe(1);
    expect(stats.body.failedMeetings).toBe(1);
    expect(stats.body.actionItemsSummary).toMatchObject({
      total: 3,
      pending: 2,
      completed: 1,
      overdue: 1,
      upcoming: 1,
    });
    expect(stats.body.recentSummaries).toHaveLength(1);
  });

  it('reports /health and /ready accurately', async () => {
    const health = await request(app).get('/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');

    const ready = await request(app).get('/ready');
    expect(ready.status).toBe(200);
    expect(ready.body.status).toBe('ready');

    markShuttingDown();
    const shuttingDownReady = await request(app).get('/ready');
    expect(shuttingDownReady.status).toBe(503);
    expect(shuttingDownReady.body.status).toBe('not_ready');
  });
});
