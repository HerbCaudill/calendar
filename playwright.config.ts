import { defineConfig, devices } from "@playwright/test"

export default defineConfig({
  testDir: "./e2e",
  testIgnore: "**/pwa/**",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "html",
  use: {
    baseURL: "http://localhost:5199",
    trace: "on-first-retry",
    // The fixtures describe a week in Barcelona.
    timezoneId: "Europe/Madrid",
    locale: "en-GB",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 840 } },
    },
    {
      name: "iphone",
      testMatch: "**/mobile.spec.ts",
      use: { ...devices["iPhone 13"] },
    },
  ],
  webServer: {
    // Its own port, so tests run while pnpm dev is serving 5179.
    command: "pnpm vite --host 127.0.0.1 --port 5199 --strictPort --bypass-lock",
    url: "http://localhost:5199",
    reuseExistingServer: false,
  },
})
