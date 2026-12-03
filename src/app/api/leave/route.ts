import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, requireStaff } from "@/lib/api"
import { leaveRequestSchema } from "@/lib/validation"
import { leaveNoticeError, workingDays } from "@/lib/workforce"
import { dbDate, ptoBalance, today } from "@/lib/workforce-server"
import { sendPush, staffIdsWith } from "@/lib/push"

// Any staff member requests time off for themselves. Planned leave needs 14 days' notice.
export async function POST(request: Request) {
  const { staff, denied } = await requireStaff("workforce:self")
  if (denied) return denied
  const { data, error } = await parseBody(request, leaveRequestSchema)
  if (error) return error
  const notice = leaveNoticeError(data.type, data.startDate, data.endDate, today())
  if (notice) return Response.json({ error: notice }, { status: 400 })
  const days = workingDays(data.startDate, data.endDate)
  if (days === 0) return Response.json({ error: "Those dates are all on a weekend" }, { status: 400 })
  if (days > 30) return Response.json({ error: "Requests can cover at most 30 working days. Split longer leave into parts." }, { status: 400 })

  const clash = await prisma.leaveRequest.findFirst({
    where: { staffId: staff.id, status: { in: ["PENDING", "APPROVED"] }, startDate: { lte: dbDate(data.endDate) }, endDate: { gte: dbDate(data.startDate) } },
  })
  if (clash) return Response.json({ error: "You already have a request covering some of those days" }, { status: 409 })
  if (data.type === "PTO") {
    const bal = await ptoBalance(staff.id, Number(data.startDate.slice(0, 4)))
    if (days > bal.remaining) return Response.json({ error: `That's ${days} days of PTO but you have ${bal.remaining} left this year (including pending requests).` }, { status: 400 })
  }

  const leave = await prisma.leaveRequest.create({
    data: { staffId: staff.id, type: data.type, startDate: dbDate(data.startDate), endDate: dbDate(data.endDate), days, reason: data.reason },
  })
  await audit(actorOf(staff), "REQUEST_LEAVE", "LeaveRequest", leave.id, { type: data.type, days })
  const managers = (await staffIdsWith(["ADMIN", "MANAGER"])).filter((id) => id !== staff.id)
  if (managers.length) await sendPush({ staffIds: managers }, { title: "Time-off request", body: "A team member requested time off.", url: "/admin/workforce?tab=leave" })
  return Response.json({ data: leave }, { status: 201 })
}
