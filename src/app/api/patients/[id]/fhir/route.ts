import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseId, requireStaff } from "@/lib/api"
import { buildFhirBundle, loadFhirInput } from "@/lib/fhir"

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("clinical:read")
  if (denied) return denied
  const id = parseId((await params).id)
  const input = id ? await loadFhirInput(prisma, id) : null
  if (!input) return Response.json({ error: "Patient not found" }, { status: 404 })
  await audit(actorOf(staff), "EXPORT_FHIR", "Patient", id)
  return new Response(JSON.stringify(buildFhirBundle(input), null, 2), {
    headers: { "Content-Type": "application/fhir+json", "Content-Disposition": `attachment; filename="patient-${id}.fhir.json"` },
  })
}
