import { defineConfig, devices } from "@playwright/test";

const PORT = 3210;
// To run several browsers in separate terminals: start `node browser-tests/server.mjs 3210` once,
// then set BROWSER_TESTS_URL=http://localhost:3210 and give each run its own --output folder.
const RUNNING = process.env.BROWSER_TESTS_URL;

// The full Chromium draws 3D on the graphics card. Playwright's default, a smaller one, does not.
// GitHub's machines have none, so there the processor draws it.
const chromium = {
  channel: "chromium",
  ...(process.env.CI && { launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } }),
};

const SIZED = ["layout.pw.ts", "edges.pw.ts"];
// The same rules on the same page give the same answer in every browser, so two sizes of Chromium are enough.
const RULES = ["access.pw.ts"];

// Files end in .pw.ts, so that Vitest does not pick them up.
export default defineConfig({
  testDir: "browser-tests",
  testMatch: "*.pw.ts",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3, // each draws a 3D vehicle; more of them slow each other down
  retries: 0, // a test that fails only sometimes is a problem to look at, not to hide
  forbidOnly: !!process.env.CI,
  // Without a graphics card, one test that shows all vehicles takes over 45 seconds.
  timeout: process.env.CI ? 180_000 : 45_000,
  expect: { timeout: process.env.CI ? 30_000 : 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: RUNNING || `http://localhost:${PORT}`,
    locale: "en-GB",
    // Without the film of each test: recording it slows the 3D picture down a lot.
    trace: { mode: "retain-on-failure", screenshots: false },
    screenshot: "only-on-failure",
  },
  // These files set their own widths, so the phones would only repeat them.
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], ...chromium } },
    { name: "firefox", testIgnore: RULES, use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", testIgnore: RULES, use: { ...devices["Desktop Safari"] } },
    { name: "iphone", testIgnore: [...SIZED, ...RULES], use: { ...devices["iPhone 15"] } },
    { name: "pixel", testIgnore: SIZED, use: { ...devices["Pixel 7"], ...chromium } },
  ],
  webServer: RUNNING ? undefined : {
    command: `node browser-tests/server.mjs ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
  },
});
