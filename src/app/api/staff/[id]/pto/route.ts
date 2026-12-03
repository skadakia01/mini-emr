import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { staffUpdateSchema } from "@/lib/validation"

// Managers set each person's yearly PTO allowance (staff:manage stays admin-only for everything else).
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("workforce:manage")
  if (denied) return denied
  const id = parseId((await params).id) ?? 0
  const { data, error } = await parseBody(request, staffUpdateSchema.pick({ ptoDaysPerYear: true }).required())
  if (error) return error
  const { count } = await prisma.staff.updateMany({ where: { id }, data })
  if (!count) return Response.json({ error: "Staff member not found" }, { status: 404 })
  await audit(actorOf(staff), "UPDATE_PTO_ALLOWANCE", "Staff", id, data)
  return Response.json({ data })
}
