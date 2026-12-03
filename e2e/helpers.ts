import { expect, type Page } from "@playwright/test"
import AxeBuilder from "@axe-core/playwright"

export const PATIENT = { mark: "mark@some-email-provider.net", lisa: "lisa@some-email-provider.net", password: "Password123!" }
export const STAFF_PASSWORD = "Staff123!"

/** Each test gets its own client IP so per-IP login rate limits don't leak between tests. */
export async function asIp(page: Page) {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.${rand()}.${rand()}.${rand()}` })
}
const rand = () => Math.floor(Math.random() * 250) + 1

export async function patientLogin(page: Page, email: string) {
  await asIp(page)
  await page.goto("/login")
  await page.getByLabel("Email address").fill(email)
  await page.getByLabel("Password").fill(PATIENT.password)
  await page.getByRole("button", { name: /sign in/i }).click()
  await page.waitForURL("**/dashboard")
}

export async function staffLogin(page: Page, email: string) {
  await asIp(page)
  await page.goto("/admin/login")
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Password", { exact: true }).fill(STAFF_PASSWORD)
  await page.getByRole("button", { name: "Sign in", exact: true }).click()
  await page.waitForURL(/\/admin$/)
}

/** Fails on serious or critical WCAG 2.x A/AA violations. */
export async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()
  const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical")
  expect(bad.map((v) => `${v.id}: ${v.help} (${v.nodes.length}× e.g. ${v.nodes[0]?.target.join(" ")})`)).toEqual([])
}
