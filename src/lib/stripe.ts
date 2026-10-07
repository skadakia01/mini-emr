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
