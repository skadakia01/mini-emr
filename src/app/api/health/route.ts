import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"

// For uptime monitors and load balancers: 200 when the database answers, 503 otherwise.
// Public, so it says nothing about configuration (integration status is in Admin → Settings).
export async function GET() {
  const started = Date.now()
  try {
    await prisma.$queryRaw`SELECT 1`
    return Response.json({ status: "ok", dbLatencyMs: Date.now() - started })
  } catch {
    return Response.json({ status: "error", db: "unreachable" }, { status: 503 })
  }
}
