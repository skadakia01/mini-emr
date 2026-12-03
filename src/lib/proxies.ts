import { prisma } from "@/lib/prisma"

/** Grants (or re-activates) caregiver access. Returns an error message for the caller to show. */
export async function grantProxy(patientId: number, caregiverEmail: string, relationship: string, grantedById: number | null) {
  const caregiver = await prisma.patient.findUnique({ where: { email: caregiverEmail }, select: { id: true, firstName: true, lastName: true } })
  if (!caregiver) return { error: "No portal account uses that email. The caregiver needs their own account first (the front desk can create one)." } as const
  if (caregiver.id === patientId) return { error: "That's this patient's own account." } as const
  const link = await prisma.patientProxy.upsert({
    where: { patientId_proxyId: { patientId, proxyId: caregiver.id } },
    create: { patientId, proxyId: caregiver.id, relationship, grantedById },
    update: { relationship, grantedById, revokedAt: null },
  })
  return { link, caregiver } as const
}

export const activeProxies = (patientId: number) =>
  prisma.patientProxy.findMany({
    where: { patientId, revokedAt: null },
    include: { proxy: { select: { firstName: true, lastName: true, email: true } } },
    orderBy: { createdAt: "asc" },
  })
