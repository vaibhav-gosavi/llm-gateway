import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';

const app = createApp({ db: { query: async () => ({}) }, redis: { ping: async () => 'PONG' } });
const valid = { model: 'gpt-4o-mini', messages: [{ role: 'user', content: 'hi' }] };
const completion = { id: 'chatcmpl-1', object: 'chat.completion', choices: [{ index: 0, message: { role: 'assistant', content: 'hello' } }] };

const mockUpstream = (status: number, body: unknown) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status }));

afterEach(() => vi.restoreAllMocks());

describe('POST /v1/chat/completions', () => {
  it('forwards a valid request to the provider and returns its response', async () => {
    const fetchSpy = mockUpstream(200, completion);
    const res = await request(app).post('/v1/chat/completions').send({ ...valid, tools: [{ type: 'function' }] });

    expect(res.status).toBe(200);
    expect(res.body).toEqual(completion);
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe('http://upstream.test/v1/chat/completions');
    expect((init!.headers as Record<string, string>).authorization).toBe('Bearer sk-test');
    expect(JSON.parse(init!.body as string)).toEqual({ ...valid, tools: [{ type: 'function' }] }); // unknown fields pass through
  });

  it.each([
    ['missing model', { messages: valid.messages }, 'model'],
    ['empty messages', { model: 'x', messages: [] }, 'messages'],
    ['bad role', { model: 'x', messages: [{ role: 'robot', content: 'hi' }] }, 'messages.0.role'],
    ['temperature out of range', { ...valid, temperature: 3 }, 'temperature'],
    ['tool message without tool_call_id', { model: 'x', messages: [{ role: 'tool', content: 'r' }] }, 'messages.0.tool_call_id'],
  ])('rejects %s with an OpenAI-style 400', async (_name, body, param) => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const res = await request(app).post('/v1/chat/completions').send(body);

    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({ type: 'invalid_request_error', param });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('rejects malformed JSON with 400', async () => {
    const res = await request(app).post('/v1/chat/completions').set('content-type', 'application/json').send('{"model":');
    expect(res.status).toBe(400);
    expect(res.body.error.type).toBe('invalid_request_error');
  });

  it('rejects stream: true until streaming lands', async () => {
    const res = await request(app).post('/v1/chat/completions').send({ ...valid, stream: true });
    expect(res.status).toBe(400);
    expect(res.body.error.param).toBe('stream');
  });

  it('passes provider 4xx/5xx through unchanged', async () => {
    mockUpstream(429, { error: { message: 'slow down', type: 'rate_limit_error' } });
    const res = await request(app).post('/v1/chat/completions').send(valid);
    expect(res.status).toBe(429);
    expect(res.body.error.message).toBe('slow down');
  });

  it('hides provider auth failures behind a 502', async () => {
    mockUpstream(401, { error: { message: 'Incorrect API key provided: sk-...abcd' } });
    const res = await request(app).post('/v1/chat/completions').send(valid);
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('upstream_auth');
    expect(JSON.stringify(res.body)).not.toContain('sk-');
  });

  it('returns 504 when the provider times out', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new DOMException('timed out', 'TimeoutError'));
    const res = await request(app).post('/v1/chat/completions').send(valid);
    expect(res.status).toBe(504);
    expect(res.body.error.code).toBe('upstream_timeout');
  });

  it('returns OpenAI-style 404 for unknown routes', async () => {
    const res = await request(app).get('/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('not_found');
  });
});
