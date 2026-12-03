import { expect, test } from "@playwright/test"
import { expectAccessible, staffLogin } from "./helpers"

const main = (page: import("@playwright/test").Page) => page.locator("#main")

test("tasks: drag a card to another column and it stays there", async ({ page }) => {
  await staffLogin(page, "nurse@mini-emr.dev")
  await page.goto("/admin/tasks")
  const card = main(page).getByRole("listitem").filter({ hasText: "Restock flu vaccine fridge" })
  await card.dragTo(main(page).getByRole("region", { name: "In progress" }))
  await expect(page.getByText("Moved to In progress")).toBeVisible()
  await page.reload()
  await expect(main(page).getByRole("region", { name: "In progress" }).getByText("Restock flu vaccine fridge", { exact: true })).toBeVisible()
  // Keyboard / touch path: the "Move to" menu.
  await main(page).getByRole("listitem").filter({ hasText: "Restock flu vaccine fridge" }).getByLabel(/Move .* to/).selectOption("DONE")
  await expect(page.getByText("Task completed")).toBeVisible()
  await expectAccessible(page)
})

test("staff: schedule, 14-day notice for time off, sick leave, clock in and out", async ({ page }) => {
  await staffLogin(page, "billing@mini-emr.dev")
  await page.getByRole("link", { name: "My schedule" }).click()
  await expect(main(page).getByRole("heading", { name: "Week at a glance" })).toBeVisible()
  await expect(main(page).getByText(/9:00 AM – 5:00 PM/).first()).toBeVisible()
  await expectAccessible(page)

  // The date picker blocks early dates, so post directly to prove the server enforces it too.
  const early = await page.request.post("/api/leave", { data: { type: "PTO", startDate: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10), endDate: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10) } })
  expect(early.status()).toBe(400)
  expect((await early.json()).error).toContain("14 days")

  await main(page).getByLabel("Type").selectOption("SICK")
  const today = await main(page).getByLabel("First day").getAttribute("min")
  await main(page).getByLabel("First day").fill(today!)
  await main(page).getByRole("button", { name: "Request time off" }).click()
  await expect(page.getByText("Request sent to your manager")).toBeVisible()
  await expect(main(page).getByText("Sick leave ·").first()).toBeVisible()

  await page.getByRole("button", { name: /Clock in/ }).click()
  await expect(page.getByRole("button", { name: /Clock out/ })).toBeVisible()
  page.once("dialog", (d) => d.accept("15"))
  await page.getByRole("button", { name: /Clock out/ }).click()
  await expect(page.getByText("Clocked out")).toBeVisible()
})

test("manager: approve time off, add a shift, approve and export timesheets", async ({ page }) => {
  await staffLogin(page, "manager@mini-emr.dev")
  await page.goto("/admin/workforce?tab=leave")
  const pending = main(page).getByRole("listitem").filter({ hasText: "Frankie FrontDesk" }).filter({ hasText: "Family trip" })
  await pending.getByRole("button", { name: "Approve" }).click()
  await expect(page.getByText("Approved", { exact: true })).toBeVisible()
  await expectAccessible(page)

  await page.goto("/admin/workforce?tab=schedule")
  const addButtons = main(page).getByRole("button", { name: /Add a shift for Alex Admin/ })
  await addButtons.last().click()
  await page.getByLabel("Start").fill("10:00")
  await page.getByLabel("End").fill("14:00")
  await page.getByRole("button", { name: "Add shift" }).click()
  await expect(page.getByText("Shift added")).toBeVisible()
  await expect(main(page).getByRole("button", { name: /Edit Alex Admin's shift .*10:00a–2:00p/ })).toBeVisible()

  await page.goto("/admin/workforce?tab=timesheets")
  await main(page).getByRole("link", { name: "Previous week" }).click()
  const row = main(page).getByRole("row").filter({ hasText: "Dr. Casey Clinician" })
  await row.getByRole("button", { name: "Approve" }).click()
  await expect(page.getByText("Timesheet approved")).toBeVisible()
  const csv = await page.request.get("/api/timesheets/export")
  expect(csv.status()).toBe(200)
  expect((await csv.text()).split("\r\n")[0]).toContain('"Staff","Email","Role","Date","Clock in"')
})

test("access: only admins and managers manage the workforce; admins set their own availability", async ({ page }) => {
  await staffLogin(page, "frontdesk@mini-emr.dev")
  await expect(page.getByRole("link", { name: "Workforce" })).toHaveCount(0)
  expect((await page.request.post("/api/shifts", { data: {} })).status()).toBe(403)
  expect((await page.request.get("/api/timesheets/export")).status()).toBe(403)

  await page.context().clearCookies()
  await staffLogin(page, "admin@mini-emr.dev")
  await page.goto("/admin/availability")
  await expect(main(page).getByText("Admin · you")).toBeVisible()
})

test("landing page: enterprise sections and accessibility", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The operating system for modern medical practices")
  for (const name of ["Six products' worth of work in one login", "Security and compliance, on by default", "Works with the tools you already trust", "Start small, grow into it"]) {
    await expect(page.getByRole("heading", { name })).toBeVisible()
  }
  await expectAccessible(page)
})
