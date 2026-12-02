import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const up = { db: { query: async () => ({}) }, redis: { ping: async () => 'PONG' } };

describe('health', () => {
  it('GET /health is always ok', async () => {
    const res = await request(createApp(up)).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('GET /health/ready is 200 when postgres and redis answer', async () => {
    const res = await request(createApp(up)).get('/health/ready');
    expect(res.status).toBe(200);
    expect(res.body.checks).toEqual({ postgres: 'ok', redis: 'ok' });
  });

  it('GET /health/ready is 503 when a dependency is down', async () => {
    const app = createApp({ ...up, redis: { ping: () => Promise.reject(new Error('offline')) } });
    const res = await request(app).get('/health/ready');
    expect(res.status).toBe(503);
    expect(res.body.checks).toEqual({ postgres: 'ok', redis: 'down' });
  });

  it('echoes a valid x-request-id and generates one otherwise', async () => {
    const app = createApp(up);
    expect((await request(app).get('/health').set('x-request-id', 'abc-123')).headers['x-request-id']).toBe('abc-123');
    expect((await request(app).get('/health').set('x-request-id', 'x'.repeat(200))).headers['x-request-id']).toMatch(
      /^[0-9a-f-]{36}$/,
    );
  });
});
