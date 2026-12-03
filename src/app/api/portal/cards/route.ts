import { getPatientFromSession } from "@/lib/auth-guard"
import { audit, rateLimit, tooManyRequests } from "@/lib/api"
import { createSetupSession, stripeEnabled } from "@/lib/stripe"
import { customerFor } from "@/lib/patient-stripe"

// Starts Stripe's hosted "save a card" page. No charge is made; card data never touches us.
export async function POST() {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  if (!stripeEnabled()) return Response.json({ error: "Online payments aren't set up yet." }, { status: 503 })
  if (!(await rateLimit(`card-setup:${patient.id}`, 10, 60 * 60_000))) return tooManyRequests()
  const base = process.env.NEXTAUTH_URL ?? "http://localhost:3000"
  try {
    const session = await createSetupSession(await customerFor(patient), `${base}/billing?card=added`, `${base}/billing`)
    await audit(patient.actor, "START_CARD_SETUP", "Patient", patient.id)
    return Response.json({ data: { url: session.url } })
  } catch (e) {
    console.error("[stripe] setup failed:", (e as Error).message)
    return Response.json({ error: "Card setup is temporarily unavailable." }, { status: 502 })
  }
}
