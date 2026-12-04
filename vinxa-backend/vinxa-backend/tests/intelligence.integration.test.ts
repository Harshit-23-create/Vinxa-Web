import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearTestDatabase, ensureTestEnv, setupTestDatabase, teardownTestDatabase } from './helpers/db';

ensureTestEnv();

import { createApp } from '../src/app';
import { Meeting } from '../src/models/Meeting';
import { Speaker } from '../src/models/Speaker';
import { TranscriptSegment } from '../src/models/TranscriptSegment';
import { processMeeting, setIntelligenceGenerator } from '../src/services/intelligence.service';

const app = createApp();

describe('AI notes, speakers, action items, transcript search, and exports', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  }, 60_000);

  beforeEach(async () => {
    await clearTestDatabase();
    setIntelligenceGenerator(null);
  });

  afterAll(async () => {
    setIntelligenceGenerator(null);
    await teardownTestDatabase();
  });

  it('generates evidence-verified notes, preserves user edits on retry, renames speakers, tracks action items, and exports', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Notes User',
      email: 'notes@example.com',
      password: 'Password123!',
    });
    const token = reg.body.token as string;
    const userId = reg.body.user.id as string;

    const meetingRes = await request(app)
      .post('/api/v1/meetings')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Product Roadmap Q3', agenda: 'Finalize launch scope' });
    const meetingId = meetingRes.body.meeting.id as string;

    await Meeting.updateOne({ _id: meetingId }, { $set: { status: 'processing', hasTranscript: true, durationMs: 60_000 } });
    const seg1 = await TranscriptSegment.create({
      meetingId,
      streamNumber: 1,
      source: 'mic',
      speaker: 0,
      speakerLabel: 'Speaker 1',
      text: 'We confirmed to launch beta on 2026-12-20 with telemetry enabled.',
      startMs: 1000,
      endMs: 5000,
      confidence: 0.95,
    });
    const spk = await Speaker.create({
      meetingId,
      ownerId: userId,
      streamNumber: 1,
      speakerNumber: 0,
      source: 'mic',
      label: 'Speaker 1',
      segmentCount: 1,
      totalDurationMs: 4000,
    });

    setIntelligenceGenerator(async () => ({
      summary: 'Team confirmed beta launch.',
      keyPoints: ['Beta launch date locked', 'Telemetry required'],
      highlights: ['Launch date confirmed'],
      decisions: [
        {
          text: 'Launch beta on 2026-12-20',
          owner: null,
          deadline: '2026-12-20',
          evidence: [{ segmentId: String(seg1._id), startMs: 1000, endMs: 5000, excerpt: 'launch beta on 2026-12-20' }],
        },
        {
          text: 'Fabricated decision with fake evidence',
          owner: null,
          deadline: null,
          evidence: [{ segmentId: '65f1a2b3c4d5e6f7a8b9c099', startMs: 0, endMs: 100, excerpt: 'none' }],
        },
      ],
      actions: [
        {
          text: 'Enable production telemetry',
          owner: 'Alice',
          deadline: '2026-12-15',
          evidence: [{ segmentId: String(seg1._id), startMs: 1000, endMs: 5000, excerpt: 'telemetry enabled' }],
        },
      ],
      suggestions: [],
      unresolvedQuestions: ['Which region goes first?'],
    }));

    await processMeeting(meetingId);

    const notesRes = await request(app).get(`/api/v1/meetings/${meetingId}/notes`).set('Authorization', `Bearer ${token}`);
    expect(notesRes.status).toBe(200);
    expect(notesRes.body.notes.summary).toBe('Team confirmed beta launch.');
    expect(notesRes.body.notes.decisions).toHaveLength(1); // fabricated one filtered out!
    expect(notesRes.body.notes.actions).toHaveLength(1);

    // Edit notes manually
    const editRes = await request(app)
      .patch(`/api/v1/meetings/${meetingId}/notes`)
      .set('Authorization', `Bearer ${token}`)
      .send({ summary: 'Custom user-edited summary.', userNotes: 'Follow up with infra team.' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.notes.version).toBe(2);
    expect(editRes.body.notes.userEditedFields).toContain('summary');

    // Verify initial AI-synced action item exists and edit it
    const initialActions = await request(app)
      .get(`/api/v1/meetings/${meetingId}/action-items`)
      .set('Authorization', `Bearer ${token}`);
    expect(initialActions.body.actionItems).toHaveLength(1);
    const actionId = initialActions.body.actionItems[0].id as string;

    const actionPatch = await request(app)
      .patch(`/api/v1/action-items/${actionId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'completed', priority: 'high' });
    expect(actionPatch.status).toBe(200);
    expect(actionPatch.body.actionItem.status).toBe('completed');
    expect(actionPatch.body.actionItem.completedAt).toBeTruthy();

    // Retry regeneration must preserve user-edited summary AND user-edited action item
    setIntelligenceGenerator(async () => ({
      summary: 'AI regenerated summary that should NOT overwrite user edit.',
      keyPoints: ['Updated key point'],
      highlights: [],
      decisions: [],
      actions: [],
      suggestions: [],
      unresolvedQuestions: [],
    }));
    const retryRes = await request(app)
      .post(`/api/v1/meetings/${meetingId}/notes/retry`)
      .set('Authorization', `Bearer ${token}`)
      .send({ preserveUserEdits: true });
    expect(retryRes.status).toBe(202);
    await new Promise((r) => setTimeout(r, 150));

    const notesAfterRetry = await request(app).get(`/api/v1/meetings/${meetingId}/notes`).set('Authorization', `Bearer ${token}`);
    expect(notesAfterRetry.body.notes.summary).toBe('Custom user-edited summary.');
    expect(notesAfterRetry.body.notes.keyPoints).toEqual(['Updated key point']);
    expect(notesAfterRetry.body.notes.userNotes).toBe('Follow up with infra team.');

    const versionsRes = await request(app)
      .get(`/api/v1/meetings/${meetingId}/notes/versions`)
      .set('Authorization', `Bearer ${token}`);
    expect(versionsRes.status).toBe(200);
    expect(versionsRes.body.versions.length).toBeGreaterThanOrEqual(2);

    // Rename speaker and verify transcript search + speaker filter
    const renameSpk = await request(app)
      .patch(`/api/v1/meetings/${meetingId}/speakers/${spk._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ label: 'Alice (PM)' });
    expect(renameSpk.status).toBe(200);

    const transcriptSearch = await request(app)
      .get(`/api/v1/meetings/${meetingId}/transcript?q=telemetry&speaker=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(transcriptSearch.status).toBe(200);
    expect(transcriptSearch.body.segments).toHaveLength(1);
    expect(transcriptSearch.body.segments[0].speakerLabel).toBe('Alice (PM)');

    // Edited action item was preserved after AI retry
    const actionList = await request(app).get(`/api/v1/meetings/${meetingId}/action-items`).set('Authorization', `Bearer ${token}`);
    expect(actionList.body.actionItems).toHaveLength(1);
    expect(actionList.body.actionItems[0].status).toBe('completed');

    // Exports (md, txt, json)
    const mdExport = await request(app).get(`/api/v1/meetings/${meetingId}/export?format=md`).set('Authorization', `Bearer ${token}`);
    expect(mdExport.status).toBe(200);
    expect(mdExport.text).toContain('# Product Roadmap Q3');
    expect(mdExport.text).toContain('Alice (PM)');

    const jsonExport = await request(app).get(`/api/v1/meetings/${meetingId}/export?format=json`).set('Authorization', `Bearer ${token}`);
    expect(jsonExport.status).toBe(200);
    const parsedExport = JSON.parse(jsonExport.text);
    expect(parsedExport.meeting.title).toBe('Product Roadmap Q3');
    expect(parsedExport.transcript).toHaveLength(1);
  });

  it('handles provider failure, preserves transcript, and succeeds on retry', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Retry User',
      email: 'retry@example.com',
      password: 'Password123!',
    });
    const token = reg.body.token as string;
    const m = await request(app).post('/api/v1/meetings').set('Authorization', `Bearer ${token}`).send({ title: 'Fail & Retry' });
    const meetingId = m.body.meeting.id as string;

    await Meeting.updateOne({ _id: meetingId }, { $set: { status: 'processing', hasTranscript: true } });
    await TranscriptSegment.create({
      meetingId,
      streamNumber: 1,
      source: 'mic',
      speaker: 0,
      text: 'Important transcript line that must never be lost.',
      startMs: 0,
      endMs: 1000,
      confidence: 0.9,
    });

    setIntelligenceGenerator(async () => {
      throw new Error('Quota exceeded 429');
    });
    await expect(processMeeting(meetingId)).rejects.toThrow('Quota exceeded 429');

    const failedMeeting = await Meeting.findById(meetingId);
    expect(failedMeeting?.status).toBe('failed');
    expect(await TranscriptSegment.countDocuments({ meetingId })).toBe(1);

    setIntelligenceGenerator(async () => ({
      summary: 'Recovered summary.',
      keyPoints: [],
      highlights: [],
      decisions: [],
      actions: [],
      suggestions: [],
      unresolvedQuestions: [],
    }));
    const retry = await request(app).post(`/api/v1/meetings/${meetingId}/notes/retry`).set('Authorization', `Bearer ${token}`);
    expect(retry.status).toBe(202);
    await new Promise((r) => setTimeout(r, 150));

    const recovered = await Meeting.findById(meetingId);
    expect(recovered?.status).toBe('completed');
  });
});
