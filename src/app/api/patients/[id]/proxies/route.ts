import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { proxyGrantSchema } from "@/lib/validation"
import { grantProxy } from "@/lib/proxies"

// Staff grant caregiver access after verifying the relationship (e.g. a parent of a minor, or a
// legal guardian / health-care power of attorney on file).
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("patient:write")
  if (denied) return denied
  const patientId = parseId((await params).id)
  if (!patientId || !(await prisma.patient.count({ where: { id: patientId } }))) return Response.json({ error: "Patient not found" }, { status: 404 })
  const { data, error } = await parseBody(request, proxyGrantSchema)
  if (error) return error
  const result = await grantProxy(patientId, data.email, data.relationship, staff.id)
  if ("error" in result) return Response.json({ error: result.error }, { status: 400 })
  await audit(actorOf(staff), "GRANT_PROXY", "PatientProxy", result.link.id, { patientId })
  return Response.json({ data: { id: result.link.id } }, { status: 201 })
}
