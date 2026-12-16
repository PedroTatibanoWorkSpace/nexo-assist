import { defineConfig, devices } from "@playwright/test";

const serviceToken = "e2e-tickets-token-0123456789";

export default defineConfig({
  testDir: "e2e",
  testMatch: /.*\.e2e\.ts$/,
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: "http://localhost:3100", trace: "retain-on-failure", locale: "pt-BR" },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1380, height: 900 } },
    },
  ],
  webServer: [
    {
      command: "rm -f data/e2e-tickets.db* && pnpm exec tsx src/main.ts",
      cwd: "../tickets",
      url: "http://localhost:4110/health",
      reuseExistingServer: false,
      env: {
        TICKETS_PORT: "4110",
        TICKETS_DATABASE_PATH: "data/e2e-tickets.db",
        TICKETS_SERVICE_TOKEN: serviceToken,
        LEGACY_FAILURE_RATE: "0",
        LEGACY_TIMEOUT_RATE: "0",
        LEGACY_LATENCY_MS: "0-0",
      },
    },
    {
      command: "rm -f data/e2e-app.db* && pnpm exec next dev --port 3100",
      url: "http://localhost:3100/login",
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        APP_DATABASE_PATH: "data/e2e-app.db",
        AGENT_MODEL: "scripted",
        SESSION_SECRET: "e2e-session-secret-with-more-than-32-characters",
        TICKETS_SERVICE_URL: "http://localhost:4110",
        TICKETS_SERVICE_TOKEN: serviceToken,
        DAILY_BUDGET_USD: "5",
      },
    },
  ],
});
