import { expect, test } from "@playwright/test"
import { PATIENT, expectAccessible, patientLogin } from "./helpers"

test("patient: sign forms, check in, then book a visit online", async ({ page }) => {
  await patientLogin(page, PATIENT.mark)
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Mark")
  await expectAccessible(page)

  // Seed has a visit tomorrow: check-in is open, but forms come first.
  await page.getByRole("link", { name: "Check in now" }).click()
  await expect(page.getByRole("heading", { name: "Check in for your visit" })).toBeVisible()
  // Sign whatever is listed (3 for an in-person visit, 4 when the next visit is by video).
  const pending = page.locator("#main").getByRole("link").filter({ hasText: /Health history|Consent to treatment|Notice of privacy|Video visit consent/ })
  while (await pending.count()) {
    await pending.first().click()
    await page.waitForURL(/\/forms\//)
    const form = page.getByRole("main").locator("form")
    await expect(form.getByRole("button", { name: "Sign and submit" })).toBeVisible()
    for (const box of await form.getByRole("checkbox").all()) await box.check()
    for (const radio of await form.getByRole("radio", { name: "No" }).all()) await radio.check()
    const emergency = form.getByLabel(/Emergency contact/)
    if (await emergency.count()) await emergency.fill("Lisa Smith (415) 555-0100")
    await form.getByLabel("Type your full name to sign").fill("Mark Johnson")
    await form.getByRole("button", { name: "Sign and submit" }).click()
    await page.waitForURL(/\/appointments\/check-in\?/)
    await expect(page.locator("#main").getByRole("heading", { name: /Forms/ })).toBeVisible()
  }
  await expect(page.locator("#main").getByText("All forms are complete.")).toBeVisible()
  await page.getByLabel("My phone number and address are correct").check()
  const payNow = page.getByLabel(/Pay copay now/)
  if (await payNow.count()) await payNow.uncheck() // Stripe isn't configured in tests
  await page.getByRole("button", { name: "Complete check-in" }).click()
  await page.waitForURL(/checkedin=1/)
  await expect(page.locator("#main").getByText("Checked in").first()).toBeVisible()

  // Online booking with the seeded bookable clinician.
  await page.getByRole("link", { name: "Book a visit" }).click()
  await expect(page.getByRole("heading", { name: "Book a visit" })).toBeVisible()
  await expectAccessible(page)
  await page.getByRole("main").locator("section").last().getByRole("button").first().click()
  await page.getByLabel("Reason for visit (optional)").fill("Annual check-up")
  await page.getByRole("button", { name: "Confirm booking" }).click()
  await page.waitForURL(/booked=1/)
  await expect(page.locator("#main").getByText("Your visit is booked")).toBeVisible()
})

test("patient: signed forms land in Documents and Health shows the visit summary", async ({ page }) => {
  await patientLogin(page, PATIENT.mark)
  await page.goto("/documents")
  await expect(page.locator("#main").getByText(/Consent to treatment \(signed/)).toBeVisible()
  await page.goto("/health")
  await expect(page.locator("#main").getByText("Your blood pressure is getting better")).toBeVisible()
  await expect(page.locator("#main").getByText("Tests ordered for you")).toBeVisible()
  // The unsigned phone-note draft is never shown to the patient.
  await expect(page.locator("#main").getByText("asking whether to fast")).toHaveCount(0)
})

test("patient: Spanish translation applies to the portal", async ({ page }) => {
  await patientLogin(page, PATIENT.mark)
  await page.goto("/profile")
  await page.locator("#main").getByLabel("Language").selectOption("es")
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Inicio" })).toBeVisible()
  await page.locator("#main").getByLabel("Idioma").selectOption("en")
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Home" })).toBeVisible()
})

test("caregiver: switch to a dependent's record and back", async ({ page }) => {
  await patientLogin(page, PATIENT.lisa)
  await page.getByLabel("Viewing").selectOption({ label: "Mark Johnson · Spouse" })
  await expect(page.getByRole("status").filter({ hasText: "You're viewing Mark Johnson's record" })).toBeVisible()
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Mark")
  // A caregiver can't change the dependent's password.
  await page.goto("/profile")
  await expect(page.getByRole("heading", { name: "Change password" })).toHaveCount(0)
  await page.getByRole("button", { name: "Switch back to my record" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Lisa")
})
