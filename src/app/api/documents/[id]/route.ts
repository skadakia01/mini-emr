import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { actorOf, audit, parseId, requireStaff } from "@/lib/api"
import { can, getCurrentStaff } from "@/lib/staff-session"

type Ctx = { params: Promise<{ id: string }> }
const notFound = () => Response.json({ error: "Document not found" }, { status: 404 })

// Staff with document:read, or the patient who owns it. Every view is audited.
export async function GET(request: NextRequest, { params }: Ctx) {
  const id = parseId((await params).id)
  if (!id) return notFound()
  const staff = await getCurrentStaff()
  const patient = staff ? null : await getPatientFromSession()
  if (!(staff && can(staff.role, "document:read")) && !patient) return Response.json({ error: "Unauthorized" }, { status: 401 })

  const doc = await prisma.document.findFirst({ where: { id, ...(patient && { patientId: patient.id }) } })
  if (!doc) return notFound()
  await audit(staff ? actorOf(staff) : `patient:${patient!.id}`, "VIEW", "Document", doc.id)

  const inline = request.nextUrl.searchParams.get("inline") === "1"
  return new Response(new Uint8Array(doc.data), {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Length": String(doc.size),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(doc.filename)}`,
      // Sandboxed CSP + nosniff are set for this path in next.config.ts.
      "Cache-Control": "private, no-store",
    },
  })
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { staff, denied } = await requireStaff("document:write")
  if (denied) return denied
  const id = parseId((await params).id)
  const { count } = id ? await prisma.document.deleteMany({ where: { id } }) : { count: 0 }
  if (!count) return notFound()
  await audit(actorOf(staff), "DELETE", "Document", id)
  return Response.json({ data: { deleted: true } })
}
