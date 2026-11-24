import 'dotenv/config';
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testIgnore: '**/demo.spec.ts',
  testDir: 'tests/e2e',
  use: {
    baseURL: 'http://127.0.0.1:3100',
    launchOptions: process.env.PLAYWRIGHT_EDGE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_EDGE_PATH }
      : undefined,
  },
  workers: 1,
  webServer: {
    command: 'pnpm start --hostname 127.0.0.1 --port 3100',
    url: 'http://127.0.0.1:3100/login',
    env: { NEXUS_PRIVATE_MODE: '1' },
    timeout: 60000,
  },
});
