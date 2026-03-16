// @ts-check
const path = require('path');
const { defineConfig, devices } = require('@playwright/test');

const projectRoot = path.resolve(__dirname);

/**
 * ToDo アプリの E2E テスト設定
 * todo/index.html をローカルサーバーで配信してテスト
 * @see https://playwright.dev/docs/test-configuration
 */
module.exports = defineConfig({
  testDir: path.join(projectRoot, 'tests', 'e2e'),
  outputDir: path.join(projectRoot, 'test-results'),
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [['list'], ['html', { outputFolder: path.join(projectRoot, 'playwright-report') }]],
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'npx serve todo -p 3000',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
});
