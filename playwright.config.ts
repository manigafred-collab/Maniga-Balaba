import { defineConfig, devices } from "@playwright/test";

// Tests de bout en bout sur l'application construite (npm run build au préalable).
// Aucune nouvelle tentative automatique : un test instable doit se voir.

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  retries: 0,
  workers: 1,
  reporter: process.env.CI ? [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]] : "list",
  use: { baseURL: "http://localhost:3000", trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "ordinateur", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /public\.spec\.ts/ },
  ],
  webServer: {
    command: "npm run start",
    url: "http://localhost:3000/api/health",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { ENABLE_DEV_MAILBOX: "1", NODE_ENV: "production" },
    // Journal du serveur visible dans la CI (erreurs côté serveur pendant les tests).
    stdout: "pipe",
    stderr: "pipe",
  },
});
