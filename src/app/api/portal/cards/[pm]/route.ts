import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { audit } from "@/lib/api"
import { detachCard } from "@/lib/stripe"
import { ownsCard } from "@/lib/patient-stripe"

export async function DELETE(_req: Request, { params }: { params: Promise<{ pm: string }> }) {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const pm = (await params).pm
  if (!/^pm_[A-Za-z0-9]+$/.test(pm) || !(await ownsCard(patient.stripeCustomerId, pm))) return Response.json({ error: "Card not found" }, { status: 404 })
  if (await prisma.paymentPlan.count({ where: { paymentMethodId: pm, status: "ACTIVE" } })) {
    return Response.json({ error: "This card pays an active payment plan. Pay off the plan or ask the office to switch it first." }, { status: 409 })
  }
  await detachCard(pm)
  await audit(patient.actor, "REMOVE_CARD", "Patient", patient.id)
  return Response.json({ data: { removed: true } })
}
