# Relay

An OpenAI-compatible LLM gateway. Apps change one base URL and keep sending normal
`POST /v1/chat/completions` requests; Relay authenticates the caller, enforces rate limits and
budgets, answers from cache when it can, routes to OpenAI / Gemini / Anthropic with circuit
breakers and fallbacks, streams the answer back, and logs the cost.

## Quick start

```bash
cp .env.example .env          # set OPENAI_API_KEY
docker compose up -d --wait   # Postgres 17 + Redis Stack
npm install
npm run dev                   # http://localhost:8080
```

```bash
curl localhost:8080/v1/chat/completions -H "content-type: application/json" \
  -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"hello"}]}'
```

| Endpoint | Purpose |
|---|---|
| `GET /health` | Liveness: the process is up |
| `GET /health/ready` | Readiness: Postgres and Redis answer (503 otherwise) |
| `POST /v1/chat/completions` | OpenAI chat completions |

Every response carries an `x-request-id` (taken from the request if valid, generated otherwise),
and the same id is on every log line for that request. Errors use OpenAI's
`{ "error": { message, type, param, code } }` shape.

## Scripts

`npm run dev` · `npm test` · `npm run typecheck` · `npm run build` · `npm start`

## Request pipeline (target)

1. Authenticate (SHA-256 hashed keys in Postgres, tenant/policy cached in Redis)
2. Validate (Zod schema of the OpenAI chat format)
3. Rate limit (Redis Lua sliding window, requests + tokens per minute)
4. Budget guard (soft limit downgrades the model, hard limit returns 402)
5. Cache (exact match, then semantic via Redis vector search)
6. Route (aliases, circuit breakers, retries with backoff + jitter, fallback chains)
7. Provider adapters (OpenAI, Gemini, Anthropic, including streaming)
8. Respond (SSE; aborts upstream on client disconnect)
9. Log asynchronously (BullMQ to Postgres + spend counters)
10. Observe (Prometheus, pino, request ids)

## Roadmap

- [x] **1. Skeleton:** TypeScript, Express, Zod, pino, health endpoints, Docker Compose, OpenAI passthrough, Vitest
- [ ] 2. Provider adapters + streaming
- [ ] 3. Tenants and keys (Drizzle, admin endpoints, auth middleware)
- [ ] 4. Rate limits and budgets
- [ ] 5. Reliability (breakers, retries, timeouts, fallbacks, mock LLM server)
- [ ] 6. Caching (exact + semantic, threshold tuned on a replay set)
- [ ] 7. Async logging and usage API
- [ ] 8. Integration tests (Testcontainers), CI, k6 load test numbers
- [ ] 9. Deploy (optional)
