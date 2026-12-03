import { defineConfig, devices } from "@playwright/test"

// End-to-end tests against a production build and a freshly seeded database.
//   createdb mini_emr_e2e
//   DATABASE_URL=postgresql://localhost/mini_emr_e2e npx prisma migrate deploy && npm run db:seed
//   npm run build && DATABASE_URL=... npm run test:e2e
const PORT = Number(process.env.E2E_PORT ?? 3100)

export default defineConfig({
  testDir: "e2e",
  // Tests change shared seed data (bookings, check-ins), so run them one at a time.
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
