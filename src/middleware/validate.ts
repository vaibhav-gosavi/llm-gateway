import type { RequestHandler } from 'express';
import type { z } from 'zod';
import { HttpError } from '../errors.js';

export const validateBody =
  (schema: z.ZodType): RequestHandler =>
  (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const issues = result.error.issues;
      const message = issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ');
      throw new HttpError(400, message, 'invalid_request_error', issues[0]?.path.join('.') || null);
    }
    req.body = result.data;
    next();
  };
