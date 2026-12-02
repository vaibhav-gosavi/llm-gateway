import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL: 'postgres://relay:relay@localhost:5432/relay',
      REDIS_URL: 'redis://localhost:6379',
      OPENAI_API_KEY: 'sk-test',
      OPENAI_BASE_URL: 'http://upstream.test/v1',
      UPSTREAM_TIMEOUT_MS: '1000',
    },
  },
});
