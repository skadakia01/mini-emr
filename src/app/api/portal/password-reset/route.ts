import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { audit, clientIp, parseBody, rateLimit, tooManyRequests } from "@/lib/api"
import { issuePasswordReset } from "@/lib/password-reset"
import { resetRequestSchema } from "@/lib/validation"

// Always answers the same way so the endpoint can't be used to discover registered emails.
export async function POST(request: NextRequest) {
  if (!(await rateLimit(`pw-reset:${await clientIp()}`))) return tooManyRequests()
  const { data, error } = await parseBody(request, resetRequestSchema)
  if (error) return error

  const patient = await prisma.patient.findUnique({
    where: { email: data.email },
    select: { id: true, email: true, firstName: true },
  })
  if (patient) {
    await issuePasswordReset(patient)
    await audit("anonymous", "REQUEST_PASSWORD_RESET", "Patient", patient.id)
  }
  return Response.json({ ok: true })
}
