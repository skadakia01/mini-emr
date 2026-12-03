import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { hashPassword } from "@/lib/passwords"
import { staffUpdateSchema } from "@/lib/validation"

type Ctx = { params: Promise<{ id: string }> }
const notFound = () => Response.json({ error: "Staff member not found" }, { status: 404 })

export async function PATCH(request: NextRequest, { params }: Ctx) {
  const { staff, denied } = await requireStaff("staff:manage")
  if (denied) return denied
  const id = parseId((await params).id)
  if (!id) return notFound()
  const { data, error } = await parseBody(request, staffUpdateSchema)
  if (error) return error

  // Lockout guard: an admin can't deactivate or demote themselves.
  if (id === staff.id && (data.active === false || (data.role && data.role !== "ADMIN"))) {
    return Response.json({ error: "You can't deactivate or demote your own account" }, { status: 400 })
  }

  const { password, reset2fa, unlock, ...rest } = data
  // New password or deactivation signs the account out everywhere.
  const revoke = password !== undefined || data.active === false
  try {
    const updated = await prisma.staff.update({
      where: { id },
      data: {
        ...rest,
        ...(password ? { password: await hashPassword(password) } : {}),
        // A password reset or an explicit unlock clears any lockout.
        ...(password || unlock ? { failedLogins: 0, lockedUntil: null } : {}),
        ...(revoke ? { passwordChangedAt: new Date() } : {}),
        // Lost phone: admin clears 2FA so the person can enroll again at next sign-in.
        ...(reset2fa ? { totpEnabled: false, totpSecret: null, totpLastStep: null } : {}),
      },
      select: { id: true, name: true, email: true, role: true, active: true },
    })
    await audit(actorOf(staff), reset2fa ? "RESET_2FA" : password ? "RESET_PASSWORD" : unlock ? "UNLOCK" : "UPDATE", "Staff", id, { fields: Object.keys(data).filter((k) => k !== "password") })
    return Response.json({ data: updated })
  } catch (e) {
    if ((e as { code?: string })?.code === "P2025") return notFound()
    throw e
  }
}
