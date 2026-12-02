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
    baseURL: "http://localhost:5179",
    trace: "on-first-retry",
    // The fixtures describe a week in Barcelona.
    timezoneId: "Europe/Madrid",
    locale: "en-GB",
  },
  // Desktop only for now: Herb decided the phone needs its own UI.
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 840 } },
    },
  ],
  webServer: {
    command: "pnpm dev --host 127.0.0.1 --port 5179 --strictPort",
    url: "http://localhost:5179",
    reuseExistingServer: false,
  },
})
