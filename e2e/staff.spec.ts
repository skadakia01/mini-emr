import { expect, test } from "@playwright/test"
import { asIp, expectAccessible, staffLogin } from "./helpers"

test("clinician: tasks, sign a draft note, amend it, lab orders", async ({ page }) => {
  await staffLogin(page, "clinician@mini-emr.dev")
  await expect(page.locator("#main").getByText("Call Mark about his A1c trend")).toBeVisible()
  await expectAccessible(page)

  await page.goto("/admin/patients")
  await page.locator("#main").getByRole("row", { name: /Mark Johnson/ }).getByRole("button", { name: "View" }).click()
  await page.waitForURL(/\/admin\/patients\/\d+/)
  await page.getByRole("tab", { name: /Notes/ }).click()
  await expect(page.locator("#main").getByText("Draft").first()).toBeVisible()
  page.once("dialog", (d) => d.accept())
  await page.getByRole("button", { name: "Edit draft" }).first().click()
  await page.getByRole("button", { name: "Sign", exact: true }).click()
  await expect(page.getByText("Note signed")).toBeVisible()

  await page.getByRole("button", { name: "Amend" }).first().click()
  await page.getByLabel("Note").fill("Correction: patient prefers morning draws.")
  page.once("dialog", (d) => d.accept())
  await page.getByRole("button", { name: "Sign", exact: true }).click()
  await expect(page.getByText("Amendment signed")).toBeVisible()
  await expect(page.locator("#main").getByText("Correction: patient prefers morning draws.")).toBeVisible()

  await page.goto("/admin/lab-orders")
  await expect(page.locator("#main").getByText("overdue")).toBeVisible()
})

test("front desk: review queue and practice-wide documents", async ({ page }) => {
  await staffLogin(page, "frontdesk@mini-emr.dev")
  await page.goto("/admin/documents?status=review")
  await expect(page.locator("#main").getByText("insurance-card-front.png")).toBeVisible()
  await page.getByRole("button", { name: "Mark insurance-card-front.png as reviewed" }).click()
  await expect(page.getByText("Marked reviewed")).toBeVisible()
  await expect(page.locator("#main").getByText("insurance-card-front.png")).toHaveCount(0)
})

test("biller: no clinical access and no New patient button", async ({ page }) => {
  await staffLogin(page, "billing@mini-emr.dev")
  await expect(page.getByRole("button", { name: /New patient/i })).toHaveCount(0)
  await page.goto("/admin/patients")
  await expect(page.getByRole("button", { name: /New patient/i })).toHaveCount(0)
  await expect(page.getByRole("link", { name: "Lab orders" })).toHaveCount(0)
  const res = await page.request.post("/api/patients/1/notes", { data: { body: "x" } })
  expect(res.status()).toBe(403)
})

test("security: five wrong passwords lock a staff account", async ({ page }) => {
  await asIp(page)
  const attempt = (password: string) =>
    page.request.post("/api/admin/auth", { data: { email: "manager@mini-emr.dev", password }, headers: { "x-forwarded-for": `172.16.${Math.floor(Math.random() * 250)}.1` } })
  for (let i = 0; i < 5; i++) expect((await attempt("wrong-password")).status()).toBe(401)
  const locked = await attempt("Staff123!")
  expect(locked.status()).toBe(423)
  expect((await locked.json()).error).toContain("locked")
})

test("accessibility: sign-in pages", async ({ page }) => {
  await page.goto("/login")
  await expectAccessible(page)
  await page.goto("/admin/login")
  await expectAccessible(page)
})
