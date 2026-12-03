import { NextRequest } from "next/server"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { audit, parseBody, rateLimit, tooManyRequests } from "@/lib/api"
import { hashPassword } from "@/lib/passwords"
import { changePasswordSchema } from "@/lib/validation"

// Changing the password signs out every session, including this one; the client re-authenticates.
export async function POST(request: NextRequest) {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  // A caregiver can never change the password of the record they're viewing.
  if (patient.viaProxy) return Response.json({ error: "Switch back to your own account to change your password." }, { status: 403 })
  if (!(await rateLimit(`patient-pw:${patient.id}`))) return tooManyRequests()
  const { data, error } = await parseBody(request, changePasswordSchema)
  if (error) return error

  const { password } = await prisma.patient.findUniqueOrThrow({ where: { id: patient.id }, select: { password: true } })
  if (!(await bcrypt.compare(data.currentPassword, password))) {
    return Response.json({ error: "Current password is incorrect" }, { status: 400 })
  }
  await prisma.patient.update({
    where: { id: patient.id },
    data: { password: await hashPassword(data.newPassword), passwordChangedAt: new Date() },
  })
  await audit(`patient:${patient.id}`, "CHANGE_PASSWORD", "Patient", patient.id)
  return Response.json({ ok: true })
}
