import { NextRequest } from "next/server"
import { audit, clientIp, parseBody, rateLimit, tooManyRequests } from "@/lib/api"
import { consumePasswordReset } from "@/lib/password-reset"
import { resetConfirmSchema } from "@/lib/validation"

export async function POST(request: NextRequest) {
  if (!(await rateLimit(`pw-reset-confirm:${await clientIp()}`, 10))) return tooManyRequests()
  const { data, error } = await parseBody(request, resetConfirmSchema)
  if (error) return error

  const patientId = await consumePasswordReset(data.token, data.password)
  if (!patientId) return Response.json({ error: "This reset link is invalid or has expired." }, { status: 400 })
  await audit(`patient:${patientId}`, "RESET_PASSWORD", "Patient", patientId)
  return Response.json({ ok: true })
}
