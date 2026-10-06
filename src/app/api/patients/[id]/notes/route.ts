import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { noteSchema } from "@/lib/validation"

type Ctx = { params: Promise<{ id: string }> }

// Append-only by design: there is no PUT/DELETE. Corrections are new notes.
export async function POST(request: NextRequest, { params }: Ctx) {
  const { staff, denied } = await requireStaff("clinical:write")
  if (denied) return denied
  const patientId = parseId((await params).id)
  if (!patientId) return Response.json({ error: "Patient not found" }, { status: 404 })
  const { data, error } = await parseBody(request, noteSchema)
  if (error) return error

  try {
    const note = await prisma.clinicalNote.create({ data: { body: data.body, patientId, authorId: staff.id } })
    await audit(actorOf(staff), "CREATE", "ClinicalNote", note.id)
    return Response.json({ data: note }, { status: 201 })
  } catch (e) {
    if ((e as { code?: string })?.code === "P2003") return Response.json({ error: "Patient not found" }, { status: 404 })
    throw e
  }
}
