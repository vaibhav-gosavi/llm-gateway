import { Router } from 'express';
import { HttpError } from '../errors.js';
import { validateBody } from '../middleware/validate.js';
import { openaiChat } from '../providers/openai.js';
import { chatRequestSchema, type ChatRequest } from '../schemas/chat.js';

export const chatRouter = Router().post('/v1/chat/completions', validateBody(chatRequestSchema), async (req, res) => {
  const body = req.body as ChatRequest;
  if (body.stream) throw new HttpError(400, 'stream: true is not supported yet', 'invalid_request_error', 'stream');

  const upstream = await openaiChat(body);
  res.status(upstream.status).json(upstream.body);
});
