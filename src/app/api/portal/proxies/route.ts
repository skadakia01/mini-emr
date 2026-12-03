import { getPatientFromSession } from "@/lib/auth-guard"
import { audit, parseBody, rateLimit, tooManyRequests } from "@/lib/api"
import { proxyGrantSchema } from "@/lib/validation"
import { grantProxy } from "@/lib/proxies"
import { notifyPatient } from "@/lib/notify"

// A patient gives someone access to their OWN record (never while acting as a caregiver).
export async function POST(request: Request) {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  if (patient.viaProxy) return Response.json({ error: "Only the patient can share their own record." }, { status: 403 })
  if (!(await rateLimit(`proxy-grant:${patient.id}`, 10, 60 * 60_000))) return tooManyRequests()
  const { data, error } = await parseBody(request, proxyGrantSchema)
  if (error) return error
  const result = await grantProxy(patient.id, data.email, data.relationship, null)
  if ("error" in result) return Response.json({ error: result.error }, { status: 400 })
  await audit(patient.actor, "GRANT_PROXY", "PatientProxy", result.link.id)
  await notifyPatient(result.caregiver.id, {
    push: { title: "Caregiver access", body: "Someone gave you access to their portal record.", url: "/dashboard" },
    email: { subject: "You've been given caregiver access", text: `Hi ${result.caregiver.firstName},\n\n${patient.firstName} ${patient.lastName} gave you access to their patient portal record. Sign in and use the "Viewing" switcher to see it.` },
  })
  return Response.json({ data: { id: result.link.id } }, { status: 201 })
}
