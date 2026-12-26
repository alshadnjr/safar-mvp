import { defineConfig, devices } from '@playwright/test';

const PORT = 3999;
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  // The map is drawn in software on GitHub's machines, so give each test more room there.
  workers: process.env.CI ? 2 : 4,
  timeout: 60_000,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure', launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }, timezoneId: 'Asia/Kolkata', locale: 'en-IN' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1360, height: 900 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    { command: 'tsx tests/run-stub.ts', port: 4999 },
    // The production server, talking to the stub. Keys are blanked so a local .env cannot change results.
    { command: 'npm start', port: PORT, env: { PORT: String(PORT), UPSTREAM_BASE: 'http://127.0.0.1:4999', GEMINI_API_KEY: '', TOMTOM_API_KEY: '', GEOAPIFY_API_KEY: '' } },
  ],
});
