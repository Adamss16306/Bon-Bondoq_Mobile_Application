import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4186";
export default defineConfig({
  testDir: "./tests",
  testMatch: "hosted.spec.ts",
  timeout: 60000,
  use: {
    baseURL,
    channel: process.platform === "win32" ? "msedge" : "chrome",
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  },
  webServer:
    process.env.BB_TEST_CONTAINER === "1"
      ? undefined
      : {
          command: "node dist/server.cjs",
          url: baseURL + "/api/health",
          env: {
            HOST: "127.0.0.1",
            PORT: "4186",
            BB_DB: ":memory:",
            BB_VOLUME: "",
          },
          reuseExistingServer: false,
        },
});
