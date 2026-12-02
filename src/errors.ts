import type { ErrorRequestHandler, RequestHandler } from 'express';

// OpenAI-compatible error: { error: { message, type, param, code } }
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly type = 'invalid_request_error',
    readonly param: string | null = null,
    readonly code: string | null = null,
  ) {
    super(message);
  }
}

export const notFound: RequestHandler = (req) => {
  throw new HttpError(404, `Unknown route: ${req.method} ${req.path}`, 'invalid_request_error', null, 'not_found');
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  // body-parser errors (bad JSON, too large) carry a 4xx `status`
  const status: number = err instanceof HttpError ? err.status : (err?.status ?? 500);
  if (status >= 500) req.log.error({ err }, 'request failed');

  res.status(status).json({
    error: {
      message: status >= 500 && !(err instanceof HttpError) ? 'Internal server error' : err.message,
      type: err instanceof HttpError ? err.type : status >= 500 ? 'api_error' : 'invalid_request_error',
      param: err instanceof HttpError ? err.param : null,
      code: err instanceof HttpError ? err.code : null,
    },
  });
};
