import { defineConfig, devices } from "@playwright/test";

// Vérification en lecture seule du site en production (aucun compte créé, rien d'enregistré).
export default defineConfig({
  testDir: ".",
  timeout: 60_000,
  retries: 0,
  workers: 1,
  reporter: "list",
  use: { baseURL: process.env.PROD_URL ?? "https://maniga-balaba.vercel.app" },
  projects: [
    { name: "ordinateur", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
