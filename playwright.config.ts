import { defineConfig, devices } from "@playwright/test";
import { testHash } from "./e2e/admin-test-credentials";

const PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "off" },
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 240_000,
    reuseExistingServer: !process.env.CI,
    env: { UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "", ADMIN_PASSWORD_HASH: process.env.ADMIN_PASSWORD_HASH_E2E ?? testHash() },
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    { name: "ipad-portrait", use: { viewport: { width: 768, height: 1024 }, hasTouch: true } },
    { name: "ipad-landscape", use: { viewport: { width: 1024, height: 768 }, hasTouch: true } },
    { name: "iphone", use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" } },
  ],
});
