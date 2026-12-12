import { defineConfig, devices } from '@playwright/test';

// E2E は本番のビルド（dist）を vite preview で /unk-typing/ の下に配って流す。開発サーバーには流さない。
// 別の作業ツリーと並行で流すときは E2E_PORT で空いているポートを指す。
const port = Number(process.env.E2E_PORT ?? 4173);
const origin = `http://127.0.0.1:${String(port)}`;

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.spec.ts',
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: `${origin}/unk-typing/`,
    timezoneId: 'Asia/Tokyo',
    locale: 'ja-JP',
    viewport: { width: 1024, height: 600 },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1024, height: 600 } } }],
  webServer: {
    command: `vite preview --host 127.0.0.1 --port ${String(port)} --strictPort`,
    url: `${origin}/unk-typing/`,
    reuseExistingServer: false,
  },
});
