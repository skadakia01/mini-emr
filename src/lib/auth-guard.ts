import { cache } from "react"
import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

/**
 * The signed-in patient with their records, or null. Sessions issued before the last password
 * change are rejected, so a reset signs out every other device. Cached per request.
 */
export const getPatientFromSession = cache(async () => {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return null

  const patient = await prisma.patient.findUnique({
    where: { id: Number(session.user.id) },
    omit: { password: true },
    include: {
      appointments: { include: { outcomes: true } },
      prescriptions: { include: { refillRequests: { orderBy: { createdAt: "desc" }, take: 1 } } },
      allergies: { orderBy: { createdAt: "asc" } },
    },
  })
  if (!patient || patient.passwordChangedAt.getTime() > (session.loginAt ?? 0)) return null
  return patient
})

/** For portal pages: the signed-in patient, or a redirect to the login page. */
export async function requirePatient() {
  const patient = await getPatientFromSession()
  if (!patient) redirect("/login")
  return patient
}
