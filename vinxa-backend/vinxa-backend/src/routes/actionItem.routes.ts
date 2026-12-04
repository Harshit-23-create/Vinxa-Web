import { Router } from 'express';
import * as actionItemController from '../controllers/actionItem.controller';
import { authenticate } from '../middleware/authenticate';

export const actionItemRouter = Router();

actionItemRouter.use(authenticate);
actionItemRouter.get('/', actionItemController.list);
actionItemRouter.patch('/:actionId', actionItemController.update);
actionItemRouter.delete('/:actionId', actionItemController.remove);
