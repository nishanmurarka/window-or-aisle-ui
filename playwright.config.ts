import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  use: {
    baseURL: "http://localhost:5174",
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    viewport: { width: 320, height: 700 },
    reducedMotion: "reduce",
  },
  webServer: {
    command: "npm run dev -- --host localhost --port 5174 --strictPort",
    url: "http://localhost:5174",
    env: { VITE_API_BASE_URL: "http://localhost:5174" },
  },
});
