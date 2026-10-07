import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { invoiceTotals } from "@/lib/billing"
import { claimUpdateSchema } from "@/lib/validation"

/**
 * action "submit": sends the 837P to the configured clearinghouse (CLEARINGHOUSE_URL, bearer CLEARINGHOUSE_API_KEY),
 *   or, without one, marks it submitted after you upload the downloaded file yourself.
 * action "mark": records the payer's response (accepted / rejected / paid / denied). PAID posts an insurance payment.
 * ponytail: generic raw-X12 HTTP adapter. Clearinghouses differ (JSON APIs, SFTP); add a per-vendor adapter here.
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("billing:write")
  if (denied) return denied
  const id = parseId((await params).id)
  const claim = id ? await prisma.claim.findUnique({ where: { id } }) : null
  if (!claim) return Response.json({ error: "Claim not found" }, { status: 404 })
  const { data, error } = await parseBody(request, claimUpdateSchema)
  if (error) return error

  if (data.action === "submit") {
    if (claim.status !== "DRAFT" && claim.status !== "REJECTED") return Response.json({ error: "Only draft or rejected claims can be submitted" }, { status: 409 })
    let message = "Marked as submitted (uploaded manually)"
    if (process.env.CLEARINGHOUSE_URL) {
      const res = await fetch(process.env.CLEARINGHOUSE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/edi-x12", Authorization: `Bearer ${process.env.CLEARINGHOUSE_API_KEY ?? ""}` },
        body: claim.x12 ?? "",
      })
      const text = (await res.text()).slice(0, 1000)
      if (!res.ok) {
        await prisma.claim.update({ where: { id: claim.id }, data: { status: "REJECTED", responseMessage: `Clearinghouse ${res.status}: ${text}` } })
        await audit(actorOf(staff), "SUBMIT_FAILED", "Claim", claim.id, { status: res.status })
        return Response.json({ error: `Clearinghouse rejected the submission (${res.status})` }, { status: 502 })
      }
      message = `Accepted for processing by clearinghouse: ${text}`
    }
    await prisma.claim.update({ where: { id: claim.id }, data: { status: "SUBMITTED", submittedAt: new Date(), responseMessage: message } })
    await audit(actorOf(staff), "SUBMIT", "Claim", claim.id)
    return Response.json({ ok: true })
  }

  if (!data.status) return Response.json({ error: "Choose a status" }, { status: 400 })
  await prisma.$transaction(async (tx) => {
    await tx.claim.update({ where: { id: claim.id }, data: { status: data.status, responseMessage: data.responseMessage ?? null, paidCents: data.paidCents ?? null } })
    if (data.status === "PAID" && data.paidCents) {
      const inv = await tx.invoice.findUniqueOrThrow({ where: { id: claim.invoiceId }, include: { lines: true, payments: true } })
      if (inv.status === "OPEN") {
        const amount = Math.min(data.paidCents, invoiceTotals(inv.lines, inv.payments).balanceCents)
        if (amount > 0) {
          await tx.payment.create({ data: { invoiceId: inv.id, amountCents: amount, method: "INSURANCE", reference: `claim:${claim.controlNumber}`, recordedById: staff.id } })
          if (amount === invoiceTotals(inv.lines, inv.payments).balanceCents) await tx.invoice.update({ where: { id: inv.id }, data: { status: "PAID" } })
        }
      }
    }
  }, { isolationLevel: "Serializable" })
  await audit(actorOf(staff), `CLAIM_${data.status}`, "Claim", claim.id, { paidCents: data.paidCents ?? null })
  return Response.json({ ok: true })
}
