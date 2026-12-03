import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { noteCreateSchema } from "@/lib/validation"
import { onNoteSigned } from "@/lib/notes"

// New notes start as drafts unless `sign` is set. Amendments (amendsNoteId) attach to a signed note
// of the same patient; signed notes themselves are never edited.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("clinical:write")
  if (denied) return denied
  const patientId = parseId((await params).id)
  if (!patientId || !(await prisma.patient.count({ where: { id: patientId } }))) return Response.json({ error: "Patient not found" }, { status: 404 })
  const { data, error } = await parseBody(request, noteCreateSchema)
  if (error) return error

  const { sign, amendsNoteId, ...content } = data
  if (amendsNoteId) {
    const original = await prisma.clinicalNote.findFirst({ where: { id: amendsNoteId, patientId, status: "SIGNED" } })
    if (!original) return Response.json({ error: "You can only amend a signed note of this patient" }, { status: 400 })
  }
  const now = new Date()
  const note = await prisma.clinicalNote.create({
    data: {
      ...content, body: content.body ?? "", patientId, authorId: staff.id, amendsNoteId,
      ...(sign && { status: "SIGNED", signedAt: now, signedById: staff.id }),
    },
  })
  await audit(actorOf(staff), sign ? "SIGN" : "CREATE", "ClinicalNote", note.id, amendsNoteId ? { amends: amendsNoteId } : undefined)
  if (sign) await onNoteSigned(note)
  return Response.json({ data: note }, { status: 201 })
}
