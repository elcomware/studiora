import { defineConfig, devices } from "@playwright/test";

// Run by tests/e2e (go test -tags e2e), which starts the real Go API behind
// internal/presentation/httpbridge and passes its address in BASE_URL.
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  retries: 0,
  reporter: [["list"]],
  // Each harness passes its own folder: Playwright empties outputDir when
  // it starts, so two checks sharing one would delete each other's traces.
  outputDir: process.env.PW_OUTPUT_DIR ?? "test-results",
  use: {
    baseURL: process.env.BASE_URL,
    launchOptions: process.env.STUDIORA_E2E_CHROMIUM ? { executablePath: process.env.STUDIORA_E2E_CHROMIUM } : undefined,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
});
