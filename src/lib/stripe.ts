import { createHmac, timingSafeEqual } from "node:crypto"

// Stripe via its REST API (no SDK): Checkout Sessions + signed webhooks.
// Card data never touches our servers; Stripe hosts the payment page.

export const stripeEnabled = () => !!process.env.STRIPE_SECRET_KEY

/** Stripe's form encoding: nested keys as a[b][c]=v. */
function encode(obj: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const key = prefix ? `${prefix}[${k}]` : k
    if (v === undefined || v === null) return []
    if (typeof v === "object") return encode(v as Record<string, unknown>, key)
    return [`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`]
  })
}

export async function createCheckoutSession(opts: {
  invoiceId: number; invoiceNumber: string; amountCents: number; email: string; successUrl: string; cancelUrl: string
}) {
  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
      // Same invoice + amount within 24h reuses the session instead of creating duplicates.
      "Idempotency-Key": `inv-${opts.invoiceId}-${opts.amountCents}-${new Date().toISOString().slice(0, 10)}`,
    },
    body: encode({
      mode: "payment",
      customer_email: opts.email,
      success_url: opts.successUrl,
      cancel_url: opts.cancelUrl,
      // Generic description: Stripe isn't a business associate for clinical details.
      line_items: { 0: { quantity: 1, price_data: { currency: "usd", unit_amount: opts.amountCents, product_data: { name: `Statement ${opts.invoiceNumber}` } } } },
      metadata: { invoice_id: opts.invoiceId },
      payment_intent_data: { metadata: { invoice_id: opts.invoiceId } },
    }).join("&"),
  })
  const json = await res.json()
  if (!res.ok) throw new Error(json.error?.message ?? "Stripe error")
  return json as { id: string; url: string }
}

/** Verifies a `Stripe-Signature` header (t=…,v1=…) over the raw body. Rejects replays older than `toleranceSec`. */
export function verifyStripeSignature(payload: string, header: string | null, secret: string, toleranceSec = 300, now = Date.now()) {
  if (!header) return false
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]))
  const t = Number(parts.t)
  const sigs = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3))
  if (!t || sigs.length === 0 || Math.abs(now / 1000 - t) > toleranceSec) return false
  const expected = createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex")
  return sigs.some((s) => s.length === expected.length && timingSafeEqual(Buffer.from(s), Buffer.from(expected)))
}

// ── Saved cards and off-session charges (v4.2) ───────────────────────────────
async function stripeApi<T>(method: "GET" | "POST", path: string, params: Record<string, unknown> = {}, idempotencyKey?: string): Promise<T> {
  const body = encode(params).join("&")
  const res = await fetch(`https://api.stripe.com/v1/${path}${method === "GET" && body ? `?${body}` : ""}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(idempotencyKey && { "Idempotency-Key": idempotencyKey }),
    },
    body: method === "POST" ? body : undefined,
  })
  const json = await res.json()
  if (!res.ok) throw Object.assign(new Error(json.error?.message ?? "Stripe error"), { code: json.error?.code as string | undefined, decline: json.error?.decline_code as string | undefined })
  return json as T
}

/** The patient's Stripe customer (created on first use, id stored on the patient). */
export async function ensureCustomer(patient: { id: number; email: string; firstName: string; lastName: string; stripeCustomerId: string | null }, save: (id: string) => Promise<unknown>) {
  if (patient.stripeCustomerId) return patient.stripeCustomerId
  const c = await stripeApi<{ id: string }>("POST", "customers", { email: patient.email, name: `${patient.firstName} ${patient.lastName}`, metadata: { patient_id: patient.id } }, `cust-${patient.id}`)
  await save(c.id)
  return c.id
}

/** Stripe-hosted page to add a card for later use (no charge). */
export const createSetupSession = (customer: string, successUrl: string, cancelUrl: string) =>
  stripeApi<{ url: string }>("POST", "checkout/sessions", { mode: "setup", currency: "usd", customer, success_url: successUrl, cancel_url: cancelUrl, payment_method_types: { 0: "card" } })

export type SavedCard = { id: string; brand: string; last4: string; expMonth: number; expYear: number }
export async function listCards(customer: string): Promise<SavedCard[]> {
  const res = await stripeApi<{ data: { id: string; card: { brand: string; last4: string; exp_month: number; exp_year: number } }[] }>("GET", `customers/${customer}/payment_methods`, { type: "card", limit: 10 })
  return res.data.map((p) => ({ id: p.id, brand: p.card.brand, last4: p.card.last4, expMonth: p.card.exp_month, expYear: p.card.exp_year }))
}

export const detachCard = (paymentMethodId: string) => stripeApi("POST", `payment_methods/${paymentMethodId}/detach`)

/** Charges a saved card without the patient present. Throws (with Stripe's message) on decline or when the bank wants 3-D Secure. */
export const chargeSavedCard = (opts: { customer: string; paymentMethodId: string; amountCents: number; invoiceId: number; invoiceNumber: string; source: "saved_card" | "plan"; idempotencyKey: string }) =>
  stripeApi<{ id: string; status: string; amount_received: number }>("POST", "payment_intents", {
    amount: opts.amountCents, currency: "usd", customer: opts.customer, payment_method: opts.paymentMethodId, off_session: true, confirm: true,
    description: `Statement ${opts.invoiceNumber}`, metadata: { invoice_id: opts.invoiceId, source: opts.source },
  }, opts.idempotencyKey)
