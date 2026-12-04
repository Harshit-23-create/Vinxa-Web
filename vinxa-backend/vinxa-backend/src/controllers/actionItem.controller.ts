import type { RequestHandler } from 'express';
import { requireAuth } from '../middleware/authenticate';
import { listActionItemsSchema, updateActionItemSchema } from '../modules/intelligence.schema';
import * as actionItemService from '../services/actionItem.service';

export const list: RequestHandler = async (req, res) => {
  const query = listActionItemsSchema.parse(req.query);
  res.json(await actionItemService.listUserActionItems(requireAuth(req).userId, query));
};

export const update: RequestHandler = async (req, res) => {
  const input = updateActionItemSchema.parse(req.body);
  res.json(await actionItemService.updateActionItem(requireAuth(req).userId, String(req.params.actionId), input));
};

export const remove: RequestHandler = async (req, res) => {
  await actionItemService.deleteActionItem(requireAuth(req).userId, String(req.params.actionId));
  res.status(204).end();
};
