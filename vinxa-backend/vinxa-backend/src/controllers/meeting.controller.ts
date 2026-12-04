import type { Request, RequestHandler } from 'express';
import { requireAuth } from '../middleware/authenticate';
import {
  createActionItemSchema,
  exportMeetingSchema,
  retryNotesSchema,
  updateActionItemSchema,
  updateNotesSchema,
} from '../modules/intelligence.schema';
import {
  createHighlightSchema,
  createMeetingSchema,
  listMeetingsSchema,
  renameMeetingSchema,
  renameSpeakerSchema,
  sourceControlSchema,
  startRecordingSchema,
  updateHighlightSchema,
} from '../modules/meeting.schema';
import { listTranscriptSchema } from '../modules/transcript.schema';
import * as actionItemService from '../services/actionItem.service';
import { exportMeeting } from '../services/export.service';
import * as highlightService from '../services/highlight.service';
import { getEvidence, getNotes, getNoteVersions, retryIntelligence, updateNotes } from '../services/intelligence.service';
import * as meetingService from '../services/meeting.service';
import * as speakerService from '../services/speaker.service';
import { listTranscript } from '../services/transcript.service';

const target = (req: Request) => [String(req.params.id), requireAuth(req).userId] as const;

export const create: RequestHandler = async (req, res) => {
  const input = createMeetingSchema.parse(req.body);
  res.status(201).json({ meeting: await meetingService.createMeeting(requireAuth(req).userId, input) });
};

export const list: RequestHandler = async (req, res) => {
  res.json(await meetingService.listMeetings(requireAuth(req).userId, listMeetingsSchema.parse(req.query)));
};

export const get: RequestHandler = async (req, res) => {
  res.json(await meetingService.getMeetingDetail(...target(req)));
};

export const rename: RequestHandler = async (req, res) => {
  const input = renameMeetingSchema.parse(req.body);
  res.json({ meeting: await meetingService.renameMeeting(...target(req), input) });
};

export const remove: RequestHandler = async (req, res) => {
  await meetingService.deleteMeeting(...target(req));
  res.status(204).end();
};

export const start: RequestHandler = async (req, res) => {
  const input = startRecordingSchema.parse(req.body);
  res.json({ meeting: await meetingService.startRecording(...target(req), input) });
};

export const pause: RequestHandler = async (req, res) => {
  res.json({ meeting: await meetingService.pauseRecording(...target(req)) });
};

export const resume: RequestHandler = async (req, res) => {
  res.json({ meeting: await meetingService.resumeRecording(...target(req)) });
};

export const stop: RequestHandler = async (req, res) => {
  res.json({ meeting: await meetingService.stopRecording(...target(req)) });
};

export const updateSources: RequestHandler = async (req, res) => {
  const input = sourceControlSchema.parse(req.body);
  res.json({ meeting: await meetingService.updateAudioSources(...target(req), input) });
};

export const status: RequestHandler = async (req, res) => {
  res.json(await meetingService.getStatus(...target(req)));
};

export const transcript: RequestHandler = async (req, res) => {
  res.json(await listTranscript(...target(req), listTranscriptSchema.parse(req.query)));
};

export const listSpeakers: RequestHandler = async (req, res) => {
  await meetingService.getOwnedMeeting(...target(req));
  res.json(await speakerService.listSpeakers(...target(req)));
};

export const renameSpeaker: RequestHandler = async (req, res) => {
  await meetingService.getOwnedMeeting(...target(req));
  const { label } = renameSpeakerSchema.parse(req.body);
  res.json(await speakerService.renameSpeaker(...target(req), String(req.params.speakerId), label));
};

export const notes: RequestHandler = async (req, res) => {
  res.json(await getNotes(...target(req)));
};

export const editNotes: RequestHandler = async (req, res) => {
  const input = updateNotesSchema.parse(req.body);
  res.json(await updateNotes(...target(req), input));
};

export const noteVersions: RequestHandler = async (req, res) => {
  res.json(await getNoteVersions(...target(req)));
};

export const evidence: RequestHandler = async (req, res) => {
  res.json(await getEvidence(...target(req), String(req.params.segmentId)));
};

export const retryNotes: RequestHandler = async (req, res) => {
  const { preserveUserEdits } = retryNotesSchema.parse(req.body ?? undefined);
  res.status(202).json(await retryIntelligence(...target(req), preserveUserEdits));
};

export const listHighlights: RequestHandler = async (req, res) => {
  await meetingService.getOwnedMeeting(...target(req));
  res.json(await highlightService.listHighlights(...target(req)));
};

export const createHighlight: RequestHandler = async (req, res) => {
  await meetingService.getOwnedMeeting(...target(req));
  const input = createHighlightSchema.parse(req.body);
  res.status(201).json(await highlightService.createHighlight(...target(req), input));
};

export const updateHighlight: RequestHandler = async (req, res) => {
  await meetingService.getOwnedMeeting(...target(req));
  const input = updateHighlightSchema.parse(req.body);
  res.json(await highlightService.updateHighlight(...target(req), String(req.params.highlightId), input));
};

export const removeHighlight: RequestHandler = async (req, res) => {
  await meetingService.getOwnedMeeting(...target(req));
  await highlightService.deleteHighlight(...target(req), String(req.params.highlightId));
  res.status(204).end();
};

export const listActionItems: RequestHandler = async (req, res) => {
  await meetingService.getOwnedMeeting(...target(req));
  res.json(await actionItemService.listMeetingActionItems(...target(req)));
};

export const createActionItem: RequestHandler = async (req, res) => {
  await meetingService.getOwnedMeeting(...target(req));
  const input = createActionItemSchema.parse(req.body);
  res.status(201).json(await actionItemService.createActionItem(...target(req), input));
};

export const updateActionItem: RequestHandler = async (req, res) => {
  const [meetingId, ownerId] = target(req);
  await meetingService.getOwnedMeeting(meetingId, ownerId);
  const input = updateActionItemSchema.parse(req.body);
  res.json(await actionItemService.updateActionItem(ownerId, String(req.params.actionId), input, meetingId));
};

export const removeActionItem: RequestHandler = async (req, res) => {
  const [meetingId, ownerId] = target(req);
  await meetingService.getOwnedMeeting(meetingId, ownerId);
  await actionItemService.deleteActionItem(ownerId, String(req.params.actionId), meetingId);
  res.status(204).end();
};

export const exportNotes: RequestHandler = async (req, res) => {
  const { format } = exportMeetingSchema.parse(req.query);
  const file = await exportMeeting(...target(req), format);
  res.setHeader('Content-Type', file.contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
  res.send(file.body);
};
