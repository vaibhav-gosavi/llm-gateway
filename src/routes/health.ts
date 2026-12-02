import { Router } from 'express';
import type { Deps } from '../app.js';

export function healthRouter(deps: Deps) {
  return Router()
    .get('/health', (_req, res) => {
      res.json({ status: 'ok' });
    })
    .get('/health/ready', async (_req, res) => {
      const [postgres, redis] = await Promise.allSettled([deps.db.query('select 1'), deps.redis.ping()]);
      const ok = postgres.status === 'fulfilled' && redis.status === 'fulfilled';
      res.status(ok ? 200 : 503).json({
        status: ok ? 'ok' : 'unavailable',
        checks: {
          postgres: postgres.status === 'fulfilled' ? 'ok' : 'down',
          redis: redis.status === 'fulfilled' ? 'ok' : 'down',
        },
      });
    });
}
