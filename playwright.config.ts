import { randomUUID } from 'node:crypto';
import { defineConfig } from '@playwright/test';
import { APP_PORT, appVars, DOUBLES_PORT, SEED_TOTP_SECRET } from './test/e2e/env';

// Definida uma vez no processo principal; os workers herdam o mesmo valor.
process.env.SEED_PASSWORD ??= randomUUID();

const state = '.wrangler/e2e';
const vars = Object.entries(appVars)
  .map(([key, value]) => `--var "${key}:${value}"`)
  .join(' ');

export default defineConfig({
  testDir: './test/e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${APP_PORT}`,
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'npx tsx test/e2e/doubles/server.ts',
      url: `http://127.0.0.1:${DOUBLES_PORT}/health`,
      reuseExistingServer: false,
    },
    {
      command: [
        `rm -rf ${state}`,
        `npm run db:migrate:local -- --persist-to ${state}`,
        `SEED_PERSIST_TO=${state} SEED_TOTP_SECRET=${SEED_TOTP_SECRET} npm run seed`,
        `npx wrangler dev --port ${APP_PORT} --persist-to ${state} ${vars}`,
      ].join(' && '),
      url: `http://127.0.0.1:${APP_PORT}/health`,
      reuseExistingServer: false,
      timeout: 90_000,
    },
  ],
});
