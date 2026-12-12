import { defineConfig, devices } from "@playwright/test";

// Run by tests/e2e (go test -tags e2e), which starts the real Go API behind
// internal/presentation/httpbridge and passes its address in BASE_URL.
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  retries: 0,
  reporter: [["list"]],
  outputDir: "test-results",
  use: {
    baseURL: process.env.BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
});
