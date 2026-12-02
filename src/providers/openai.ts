import { config } from '../config.js';
import { HttpError } from '../errors.js';
import type { ChatRequest } from '../schemas/chat.js';

// Phase 1: plain non-streaming passthrough. Phase 2 replaces this with the Provider interface.
export async function openaiChat(body: ChatRequest): Promise<{ status: number; body: unknown }> {
  let res: Response;
  let json: unknown;
  try {
    res = await fetch(`${config.OPENAI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${config.OPENAI_API_KEY}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(config.UPSTREAM_TIMEOUT_MS),
    });
    json = await res.json();
  } catch (err) {
    if (err instanceof DOMException && err.name === 'TimeoutError') {
      throw new HttpError(504, 'Upstream provider timed out', 'api_error', null, 'upstream_timeout');
    }
    throw new HttpError(502, 'Upstream provider unreachable or returned invalid JSON', 'api_error', null, 'upstream_error');
  }

  // The provider key is the gateway's secret, not the caller's problem: don't leak its auth errors.
  if (res.status === 401 || res.status === 403) {
    throw new HttpError(502, 'Upstream provider rejected the gateway credentials', 'api_error', null, 'upstream_auth');
  }
  return { status: res.status, body: json };
}
