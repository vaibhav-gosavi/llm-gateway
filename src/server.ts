import pg from 'pg';
import { createClient } from 'redis';
import { createApp } from './app.js';
import { config } from './config.js';
import { logger } from './logger.js';

const db = new pg.Pool({ connectionString: config.DATABASE_URL, connectionTimeoutMillis: 2000 });
db.on('error', (err) => logger.error({ err }, 'postgres idle client error'));

// Fail fast while disconnected instead of queueing commands forever.
const redis = createClient({ url: config.REDIS_URL, disableOfflineQueue: true });
redis.on('error', (err) => logger.error({ err }, 'redis error'));
redis.connect().catch((err) => logger.error({ err }, 'redis initial connect failed'));

const server = createApp({ db, redis }).listen(config.PORT, () => {
  logger.info({ port: config.PORT }, 'relay listening');
});

async function shutdown(signal: string) {
  logger.info({ signal }, 'shutting down');
  server.close();
  await Promise.allSettled([db.end(), redis.close()]);
  process.exit(0);
}
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
