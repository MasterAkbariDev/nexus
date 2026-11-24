import { defineConfig } from '@playwright/test';
import privateConfig from './playwright.config';

const baseURL = 'http://127.0.0.1:3101';

export default defineConfig({
  ...privateConfig,
  testIgnore: [],
  testMatch: '**/demo.spec.ts',
  use: { ...privateConfig.use, baseURL },
  webServer: {
    command: 'pnpm start --hostname 127.0.0.1 --port 3101',
    url: baseURL,
    env: { NEXUS_PRIVATE_MODE: '0' },
    timeout: 60000,
  },
});
