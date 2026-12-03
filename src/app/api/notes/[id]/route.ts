import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { noteUpdateSchema } from "@/lib/validation"
import { onNoteSigned } from "@/lib/notes"

type Ctx = { params: Promise<{ id: string }> }

// Only the author can edit, sign or discard their own DRAFT. The status condition in each write
// makes it race-safe: a note signed in another tab can't be changed afterwards.
export async function PATCH(request: Request, { params }: Ctx) {
  const { staff, denied } = await requireStaff("clinical:write")
  if (denied) return denied
  const id = parseId((await params).id)
  const { data, error } = await parseBody(request, noteUpdateSchema)
  if (error) return error
  const { sign, ...content } = data
  const { body, ...fields } = content

  const where = { id: id ?? 0, authorId: staff.id, status: "DRAFT" as const }
  const draft = await prisma.clinicalNote.findFirst({ where })
  if (!draft) return Response.json({ error: "Draft not found, already signed, or written by someone else" }, { status: 409 })
  const merged = { ...draft, ...content }
  if (sign && ![merged.body, merged.subjective, merged.objective, merged.assessment, merged.plan].some((x) => x && x.trim())) {
    return Response.json({ error: "Can't sign an empty note" }, { status: 400 })
  }
  const now = new Date()
  const { count } = await prisma.clinicalNote.updateMany({
    where,
    data: {
      ...fields,
      ...(body !== undefined && { body: body ?? "" }),
      ...(sign && { status: "SIGNED" as const, signedAt: now, signedById: staff.id }),
    },
  })
  if (!count) return Response.json({ error: "This note was signed in the meantime" }, { status: 409 })
  await audit(actorOf(staff), sign ? "SIGN" : "UPDATE", "ClinicalNote", draft.id)
  if (sign) await onNoteSigned(merged)
  return Response.json({ data: { id: draft.id, status: sign ? "SIGNED" : "DRAFT" } })
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { staff, denied } = await requireStaff("clinical:write")
  if (denied) return denied
  const id = parseId((await params).id)
  const { count } = await prisma.clinicalNote.deleteMany({ where: { id: id ?? 0, authorId: staff.id, status: "DRAFT" } })
  if (!count) return Response.json({ error: "Only your own unsigned drafts can be discarded" }, { status: 409 })
  await audit(actorOf(staff), "DELETE", "ClinicalNote", id)
  return Response.json({ data: { deleted: true } })
}
