import { defineConfig, devices } from "@playwright/test";

const browserChannel = process.env.PLAYWRIGHT_CHANNEL || "chrome";
const e2ePort = Number(process.env.PLAYWRIGHT_PORT || 3012);

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  use: {
    baseURL: `http://127.0.0.1:${e2ePort}`,
    channel: browserChannel,
    trace: "on-first-retry",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: browserChannel } },
    { name: "mobile", use: { ...devices["Pixel 5"], channel: browserChannel } },
  ],
  webServer: {
    command: `npx next start -p ${e2ePort}`,
    url: `http://127.0.0.1:${e2ePort}/api/health`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
