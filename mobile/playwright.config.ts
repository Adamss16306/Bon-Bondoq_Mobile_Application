import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.e2e.ts",
  workers: 1,
  timeout: 60000,
  use: {
    channel: "msedge",
    baseURL: "http://localhost:8082",
    viewport: { width: 390, height: 844 },
    headless: true,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
});
