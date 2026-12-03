import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { clientIp, parseBody, rateLimit, requireStaff, tooManyRequests } from "@/lib/api"
import { waitlistSchema } from "@/lib/validation"

// Public, unauthenticated. Same response whether or not the email was already on the list.
export async function POST(request: NextRequest) {
  if (!(await rateLimit(`waitlist:${await clientIp()}`, 5, 60 * 60_000))) return tooManyRequests()
  const { data, error } = await parseBody(request, waitlistSchema)
  if (error) return error
  await prisma.waitlistSignup.upsert({ where: { email: data.email }, create: data, update: {} })
  return Response.json({ ok: true })
}

// Admin CSV export. Cells are quoted, and formula-leading characters neutralized (CSV injection).
export async function GET() {
  const { denied } = await requireStaff("waitlist:read")
  if (denied) return denied
  const rows = await prisma.waitlistSignup.findMany({ orderBy: { createdAt: "asc" } })
  const cell = (v: string | null) => `"${(v ?? "").replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`
  const csv = [
    "email,name,organization,role,joined",
    ...rows.map((r) => [r.email, r.name, r.organization, r.role, r.createdAt.toISOString()].map(cell).join(",")),
  ].join("\r\n")
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="waitlist.csv"' },
  })
}
