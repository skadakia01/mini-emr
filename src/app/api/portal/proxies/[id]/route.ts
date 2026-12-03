import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { audit, parseId } from "@/lib/api"

// The patient can revoke anyone's access to their record; a caregiver can drop their own access.
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const id = parseId((await params).id) ?? 0
  const me = patient.account.id
  const { count } = await prisma.patientProxy.updateMany({
    where: { id, revokedAt: null, OR: [{ patientId: me }, { proxyId: me }] },
    data: { revokedAt: new Date() },
  })
  if (!count) return Response.json({ error: "Not found" }, { status: 404 })
  await audit(patient.actor, "REVOKE_PROXY", "PatientProxy", id)
  return Response.json({ data: { revoked: true } })
}
