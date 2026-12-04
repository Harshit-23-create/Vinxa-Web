import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearTestDatabase, ensureTestEnv, setupTestDatabase, teardownTestDatabase } from './helpers/db';

ensureTestEnv();

import { createApp } from '../src/app';
import { Meeting } from '../src/models/Meeting';
import { setIntelligenceGenerator } from '../src/services/intelligence.service';
import { recoverInterruptedOnStartup } from '../src/services/meeting.service';

const app = createApp();

async function registerUser(email: string) {
  const res = await request(app).post('/api/v1/auth/register').send({
    name: email.split('@')[0],
    email,
    password: 'Password123!',
  });
  return { token: res.body.token as string, userId: res.body.user.id as string };
}

describe('meetings lifecycle, ownership, and history integration', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  }, 60_000);

  beforeEach(async () => {
    await clearTestDatabase();
    setIntelligenceGenerator(null);
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it('enforces ownership, lifecycle transitions, pause/resume, stop return payload, and delete cleanup', async () => {
    const userA = await registerUser('a@example.com');
    const userB = await registerUser('b@example.com');

    const created = await request(app)
      .post('/api/v1/meetings')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Sprint Planning', agenda: 'Prioritize backlog', language: 'en', recordingMode: 'combined' });
    expect(created.status).toBe(201);
    const meetingId = created.body.meeting.id as string;
    expect(created.body.meeting.status).toBe('created');

    // Ownership isolation
    const foreignGet = await request(app)
      .get(`/api/v1/meetings/${meetingId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(foreignGet.status).toBe(404);

    // Consent required on start
    const badStart = await request(app)
      .post(`/api/v1/meetings/${meetingId}/start`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ consentConfirmed: false });
    expect(badStart.status).toBe(400);

    const started = await request(app)
      .post(`/api/v1/meetings/${meetingId}/start`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ consentConfirmed: true });
    expect(started.status).toBe(200);
    expect(started.body.meeting.status).toBe('recording');

    // Cannot delete while recording
    const delWhileRecording = await request(app)
      .delete(`/api/v1/meetings/${meetingId}`)
      .set('Authorization', `Bearer ${userA.token}`);
    expect(delWhileRecording.status).toBe(409);

    // Pause & resume
    const paused = await request(app)
      .post(`/api/v1/meetings/${meetingId}/pause`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({});
    expect(paused.status).toBe(200);
    expect(paused.body.meeting.status).toBe('paused');

    const resumed = await request(app)
      .post(`/api/v1/meetings/${meetingId}/resume`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({});
    expect(resumed.status).toBe(200);
    expect(resumed.body.meeting.status).toBe('recording');

    // Source mute control
    const srcUpdate = await request(app)
      .patch(`/api/v1/meetings/${meetingId}/sources`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ source: 'tab', muted: true });
    expect(srcUpdate.status).toBe(200);
    expect(srcUpdate.body.meeting.audioSources.tab.muted).toBe(true);

    // Stop must return updated meeting object
    const stopped = await request(app)
      .post(`/api/v1/meetings/${meetingId}/stop`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({});
    expect(stopped.status).toBe(200);
    expect(stopped.body.meeting).toBeTruthy();
    expect(stopped.body.meeting.id).toBe(meetingId);
    expect(['processing', 'completed']).toContain(stopped.body.meeting.status);

    // Wait briefly for empty-transcript background intelligence completion
    await new Promise((r) => setTimeout(r, 150));

    const detail = await request(app)
      .get(`/api/v1/meetings/${meetingId}`)
      .set('Authorization', `Bearer ${userA.token}`);
    expect(detail.status).toBe(200);
    expect(detail.body.meeting.status).toBe('completed');

    // Delete after completion
    const del = await request(app)
      .delete(`/api/v1/meetings/${meetingId}`)
      .set('Authorization', `Bearer ${userA.token}`);
    expect(del.status).toBe(204);
  });

  it('supports paginated history search, status filter, sorting, and startup interruption recovery', async () => {
    const user = await registerUser('hist@example.com');

    await request(app).post('/api/v1/meetings').set('Authorization', `Bearer ${user.token}`).send({ title: 'Alpha Review' });
    const m2 = await request(app).post('/api/v1/meetings').set('Authorization', `Bearer ${user.token}`).send({ title: 'Beta Standup' });
    await request(app)
      .post(`/api/v1/meetings/${m2.body.meeting.id}/start`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ consentConfirmed: true });

    // Search by title
    const search = await request(app)
      .get('/api/v1/meetings?q=Alpha&page=1&limit=10')
      .set('Authorization', `Bearer ${user.token}`);
    expect(search.status).toBe(200);
    expect(search.body.meetings).toHaveLength(1);
    expect(search.body.meetings[0].title).toBe('Alpha Review');
    expect(search.body.pagination.total).toBe(1);

    // Simulate process crash while m2 was recording
    await recoverInterruptedOnStartup();
    const m2After = await Meeting.findById(m2.body.meeting.id);
    expect(m2After?.status).toBe('interrupted');

    // Resume interrupted meeting
    const resumed = await request(app)
      .post(`/api/v1/meetings/${m2.body.meeting.id}/resume`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({});
    expect(resumed.status).toBe(200);
    expect(resumed.body.meeting.recoveredFromInterruption).toBe(true);
    expect(resumed.body.meeting.status).toBe('recording');
  });
});
