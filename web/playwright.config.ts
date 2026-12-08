import { defineConfig, devices } from '@playwright/test';

// Mobile is the main way participants use the app, so the smoke test runs at
// phone sizes. It serves the handover build (dist-lib) inside a bare host page.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4174', trace: 'off' },
  webServer: {
    command: 'node e2e/serve.mjs',
    url: 'http://localhost:4174/e2e/host.html',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    // Chromium for both, so one preinstalled browser covers the run; the
    // device presets set phone screen size, touch and user agent.
    {
      name: 'iphone',
      use: { ...devices['iPhone 13'], browserName: 'chromium' },
    },
    { name: 'android', use: { ...devices['Pixel 7'] } },
  ],
});
