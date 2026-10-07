import { actorOf, audit, requireStaff } from "@/lib/api"
import { verifyAuditChain } from "@/lib/audit-chain"

export async function GET() {
  const { staff, denied } = await requireStaff("audit:read")
  if (denied) return denied
  const result = await verifyAuditChain()
  await audit(actorOf(staff), "VERIFY", "AuditLog", null, result)
  return Response.json({ data: result })
}
