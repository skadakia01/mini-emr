import { cache } from "react"
import { cookies } from "next/headers"
import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

/** Which record a caregiver is currently viewing. Validated against PatientProxy on every request. */
export const ACTING_AS_COOKIE = "acting_as"

/**
 * The patient record this session is working on, or null. Usually the signed-in patient; for a
 * caregiver who switched records, the person they have proxy access to. Sessions issued before the
 * account's last password change are rejected, so a reset signs out every other device. Cached per request.
 *
 * - `account`: the person actually signed in (use for password changes and granting access).
 * - `actor`: the audit-log actor, always the signed-in person.
 * - `viaProxy`: set while acting for someone else.
 */
export const getPatientFromSession = cache(async () => {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return null
  const accountId = Number(session.user.id)

  const account = await prisma.patient.findUnique({
    where: { id: accountId },
    select: { id: true, firstName: true, lastName: true, passwordChangedAt: true, locale: true },
  })
  if (!account || account.passwordChangedAt.getTime() > (session.loginAt ?? 0)) return null

  let recordId = accountId
  let viaProxy: { relationship: string } | null = null
  const actingAs = Number((await cookies()).get(ACTING_AS_COOKIE)?.value)
  if (Number.isInteger(actingAs) && actingAs > 0 && actingAs !== accountId) {
    const link = await prisma.patientProxy.findFirst({ where: { patientId: actingAs, proxyId: accountId, revokedAt: null } })
    if (link) {
      recordId = actingAs
      viaProxy = { relationship: link.relationship }
    }
  }

  const patient = await prisma.patient.findUnique({
    where: { id: recordId },
    omit: { password: true },
    include: {
      appointments: { include: { outcomes: true, checkIns: { select: { occurrenceAt: true } } } },
      prescriptions: { include: { refillRequests: { orderBy: { createdAt: "desc" }, take: 1 } } },
      allergies: { orderBy: { createdAt: "asc" } },
    },
  })
  if (!patient) return null
  return Object.assign(patient, {
    account: { id: account.id, firstName: account.firstName, lastName: account.lastName, locale: account.locale },
    actor: `patient:${account.id}`,
    viaProxy,
  })
})

export type SessionPatient = NonNullable<Awaited<ReturnType<typeof getPatientFromSession>>>

/** For portal pages: the signed-in patient, or a redirect to the login page. */
export async function requirePatient() {
  const patient = await getPatientFromSession()
  if (!patient) redirect("/login")
  return patient
}

/** Records a signed-in account can switch to (its own first). */
export async function proxyRecords(accountId: number) {
  const links = await prisma.patientProxy.findMany({
    where: { proxyId: accountId, revokedAt: null },
    include: { patient: { select: { id: true, firstName: true, lastName: true } } },
    orderBy: { createdAt: "asc" },
  })
  return links.map((l) => ({ id: l.patient.id, name: `${l.patient.firstName} ${l.patient.lastName}`, relationship: l.relationship }))
}
