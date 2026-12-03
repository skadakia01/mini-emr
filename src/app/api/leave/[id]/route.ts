import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { can } from "@/lib/staff-session"
import { leaveActionSchema } from "@/lib/validation"
import { practiceTz } from "@/lib/booking"
import { addDays, dayStart } from "@/lib/workforce"
import { fromDbDate, today } from "@/lib/workforce-server"
import { sendPush } from "@/lib/push"

// approve / deny: admins and managers, never their own request.
// cancel: the requester (pending, or approved and not yet started) or a manager.
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("workforce:self")
  if (denied) return denied
  const id = parseId((await params).id) ?? 0
  const { data, error } = await parseBody(request, leaveActionSchema)
  if (error) return error
  const leave = await prisma.leaveRequest.findUnique({ where: { id } })
  if (!leave) return Response.json({ error: "Request not found" }, { status: 404 })
  const manager = can(staff.role, "workforce:manage")
  const tz = practiceTz()

  if (data.action === "cancel") {
    const own = leave.staffId === staff.id
    const started = fromDbDate(leave.startDate) <= today()
    if (!(manager || (own && (leave.status === "PENDING" || (leave.status === "APPROVED" && !started))))) {
      return Response.json({ error: "This request can't be cancelled" }, { status: 403 })
    }
    if (leave.status !== "PENDING" && leave.status !== "APPROVED") return Response.json({ error: "Already decided" }, { status: 409 })
    await prisma.$transaction([
      prisma.leaveRequest.update({ where: { id }, data: { status: "CANCELLED", decisionNote: data.note } }),
      ...(leave.timeOffId ? [prisma.timeOff.deleteMany({ where: { id: leave.timeOffId } })] : []),
    ])
    await audit(actorOf(staff), "CANCEL_LEAVE", "LeaveRequest", id)
    return Response.json({ data: { status: "CANCELLED" } })
  }

  if (!manager) return Response.json({ error: "Forbidden" }, { status: 403 })
  if (leave.staffId === staff.id) return Response.json({ error: "Someone else has to decide your own request" }, { status: 403 })
  const approve = data.action === "approve"
  // The status condition makes this race-safe: two managers can't both decide it.
  const { count } = await prisma.leaveRequest.updateMany({
    where: { id, status: "PENDING" },
    data: { status: approve ? "APPROVED" : "DENIED", decidedById: staff.id, decidedAt: new Date(), decisionNote: data.note },
  })
  if (!count) return Response.json({ error: "This request was already decided" }, { status: 409 })
  if (approve) {
    // Block online booking for the whole leave (a no-op for people with no bookable hours).
    const off = await prisma.timeOff.create({
      data: { staffId: leave.staffId, startsAt: dayStart(fromDbDate(leave.startDate), tz), endsAt: dayStart(addDays(fromDbDate(leave.endDate), 1), tz), reason: `${leave.type === "PTO" ? "PTO" : leave.type.toLowerCase()} (approved)` },
    })
    await prisma.leaveRequest.update({ where: { id }, data: { timeOffId: off.id } })
  }
  await audit(actorOf(staff), approve ? "APPROVE_LEAVE" : "DENY_LEAVE", "LeaveRequest", id)
  await sendPush({ staffIds: [leave.staffId] }, { title: approve ? "Time off approved" : "Time off not approved", body: "Your time-off request was answered.", url: "/admin/my-schedule" })
  return Response.json({ data: { status: approve ? "APPROVED" : "DENIED" } })
}
