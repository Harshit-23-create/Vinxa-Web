import { Router } from 'express';
import * as meetingController from '../controllers/meeting.controller';
import { authenticate } from '../middleware/authenticate';

export const meetingRouter = Router();

meetingRouter.use(authenticate);

meetingRouter.route('/').post(meetingController.create).get(meetingController.list);
meetingRouter.route('/:id').get(meetingController.get).patch(meetingController.rename).delete(meetingController.remove);

meetingRouter.post('/:id/start', meetingController.start);
meetingRouter.post('/:id/pause', meetingController.pause);
meetingRouter.post('/:id/resume', meetingController.resume);
meetingRouter.post('/:id/stop', meetingController.stop);
meetingRouter.patch('/:id/sources', meetingController.updateSources);
meetingRouter.get('/:id/status', meetingController.status);

meetingRouter.get('/:id/transcript', meetingController.transcript);

meetingRouter.get('/:id/speakers', meetingController.listSpeakers);
meetingRouter.patch('/:id/speakers/:speakerId', meetingController.renameSpeaker);

meetingRouter.get('/:id/notes', meetingController.notes);
meetingRouter.patch('/:id/notes', meetingController.editNotes);
meetingRouter.get('/:id/notes/versions', meetingController.noteVersions);
meetingRouter.post('/:id/notes/retry', meetingController.retryNotes);

meetingRouter.get('/:id/evidence/:segmentId', meetingController.evidence);

meetingRouter.route('/:id/highlights').get(meetingController.listHighlights).post(meetingController.createHighlight);
meetingRouter
  .route('/:id/highlights/:highlightId')
  .patch(meetingController.updateHighlight)
  .delete(meetingController.removeHighlight);

meetingRouter.route('/:id/action-items').get(meetingController.listActionItems).post(meetingController.createActionItem);
meetingRouter
  .route('/:id/action-items/:actionId')
  .patch(meetingController.updateActionItem)
  .delete(meetingController.removeActionItem);

meetingRouter.get('/:id/export', meetingController.exportNotes);
