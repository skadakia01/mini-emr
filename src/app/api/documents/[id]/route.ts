import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { can, getCurrentStaff } from "@/lib/staff-session"
import { deleteDocumentObjects, loadDocumentBytes } from "@/lib/storage"
import { documentReviewSchema } from "@/lib/validation"

type Ctx = { params: Promise<{ id: string }> }
const notFound = () => Response.json({ error: "Document not found" }, { status: 404 })

// Staff with document:read, or the patient who owns it (or their caregiver). Every view is audited.
export async function GET(request: NextRequest, { params }: Ctx) {
  const id = parseId((await params).id)
  if (!id) return notFound()
  const staff = await getCurrentStaff()
  const patient = staff ? null : await getPatientFromSession()
  if (!(staff && can(staff.role, "document:read")) && !patient) return Response.json({ error: "Unauthorized" }, { status: 401 })

  const doc = await prisma.document.findFirst({ where: { id, ...(patient && { patientId: patient.id }) } })
  if (!doc) return notFound()
  const bytes = await loadDocumentBytes(doc)
  await audit(staff ? actorOf(staff) : patient!.actor, "VIEW", "Document", doc.id)

  const inline = request.nextUrl.searchParams.get("inline") === "1"
  return new Response(bytes, {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Length": String(bytes.length),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(doc.filename)}`,
      // Sandboxed CSP + nosniff are set for this path in next.config.ts.
      "Cache-Control": "private, no-store",
    },
  })
}

/** Review queue: mark a patient upload as reviewed (or send it back to the queue). */
export async function PATCH(request: NextRequest, { params }: Ctx) {
  const { staff, denied } = await requireStaff("document:write")
  if (denied) return denied
  const id = parseId((await params).id)
  const { data, error } = await parseBody(request, documentReviewSchema)
  if (error) return error
  const { count } = id
    ? await prisma.document.updateMany({ where: { id }, data: data.reviewed ? { reviewedAt: new Date(), reviewedById: staff.id } : { reviewedAt: null, reviewedById: null } })
    : { count: 0 }
  if (!count) return notFound()
  await audit(actorOf(staff), data.reviewed ? "REVIEW" : "UNREVIEW", "Document", id)
  return Response.json({ data: { reviewed: data.reviewed } })
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { staff, denied } = await requireStaff("document:write")
  if (denied) return denied
  const id = parseId((await params).id)
  const doc = id ? await prisma.document.findUnique({ where: { id }, select: { storageKey: true } }) : null
  if (!doc) return notFound()
  await prisma.document.delete({ where: { id: id! } })
  await deleteDocumentObjects([doc.storageKey])
  await audit(actorOf(staff), "DELETE", "Document", id)
  return Response.json({ data: { deleted: true } })
}
