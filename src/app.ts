import { randomUUID } from 'node:crypto';
import express from 'express';
import { pinoHttp } from 'pino-http';
import { errorHandler, notFound } from './errors.js';
import { logger } from './logger.js';
import { chatRouter } from './routes/chat.js';
import { healthRouter } from './routes/health.js';

// Only what the app touches, so tests can pass fakes and later phases can pass Testcontainers clients.
export interface Deps {
  db: { query(sql: string): Promise<unknown> };
  redis: { ping(): Promise<unknown> };
}

const REQUEST_ID = /^[\w.-]{1,128}$/;

export function createApp(deps: Deps) {
  const app = express();
  app.disable('x-powered-by');

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const incoming = req.headers['x-request-id'];
        const id = typeof incoming === 'string' && REQUEST_ID.test(incoming) ? incoming : randomUUID();
        res.setHeader('x-request-id', id);
        return id;
      },
    }),
  );
  app.use(express.json({ limit: '2mb' }));

  app.use(healthRouter(deps));
  app.use(chatRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
