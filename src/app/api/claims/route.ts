import { NextRequest } from "next/server"
import { randomInt } from "node:crypto"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, requireStaff } from "@/lib/api"
import { getSettings } from "@/lib/settings"
import { build837P, claimProblems, parseUsAddress } from "@/lib/x12"
import { claimCreateSchema } from "@/lib/validation"

// Creates a claim (with its generated 837P) from an issued invoice and an insurance policy.
export async function POST(request: NextRequest) {
  const { staff, denied } = await requireStaff("billing:write")
  if (denied) return denied
  const { data, error } = await parseBody(request, claimCreateSchema)
  if (error) return error

  const inv = await prisma.invoice.findUnique({ where: { id: data.invoiceId }, include: { lines: true, patient: true } })
  if (!inv || inv.status === "DRAFT" || inv.status === "VOID") return Response.json({ error: "Claims need an issued invoice" }, { status: 409 })
  const policy = await prisma.insurancePolicy.findFirst({ where: { id: data.policyId, patientId: inv.patientId, active: true } })
  if (!policy) return Response.json({ error: "Policy not found for this patient" }, { status: 404 })
  if (policy.relationship !== "SELF") return Response.json({ error: "Claims for dependents (subscriber isn't the patient) aren't supported yet" }, { status: 422 })

  const settings = await getSettings()
  const patientAddress = parseUsAddress(inv.patient.address)
  const input = {
    provider: { name: settings.name, npi: settings.npi ?? "", taxId: settings.taxId ?? "", phone: settings.phone, address: { line: settings.addressLine, city: settings.city, state: settings.state, zip: settings.zip } },
    patient: { firstName: inv.patient.firstName, lastName: inv.patient.lastName, dateOfBirth: inv.patient.dateOfBirth ?? new Date(NaN), address: patientAddress ?? { line: "", city: "", state: "", zip: "" } },
    policy: { payerName: policy.payerName, payerId: policy.payerId ?? "", memberId: policy.memberId, groupNumber: policy.groupNumber },
    diagnosisCodes: data.diagnosisCodes,
    placeOfService: data.placeOfService,
    lines: inv.lines.map((l) => ({ code: l.code ?? "", quantity: l.quantity, unitPriceCents: l.unitPriceCents, serviceDate: inv.issuedAt ?? inv.createdAt })),
  }
  const problems = claimProblems(input)
  if (!inv.patient.dateOfBirth) problems.push("Patient date of birth is missing")
  if (!patientAddress) problems.push('Patient address must look like "Street, City, ST 12345"')
  if (problems.length) return Response.json({ error: problems.join(". "), problems }, { status: 422 })

  const controlNumber = `C${inv.id}${Date.now().toString(36).toUpperCase()}`.slice(0, 20)
  const x12 = build837P({
    ...input, controlNumber, interchangeNumber: randomInt(1, 999_999_999), createdAt: new Date(),
    senderId: process.env.CLEARINGHOUSE_SENDER_ID ?? settings.taxId!.replace("-", ""),
    receiverId: process.env.CLEARINGHOUSE_RECEIVER_ID ?? "CLEARINGHOUSE",
    receiverName: process.env.CLEARINGHOUSE_NAME ?? "CLEARINGHOUSE",
  })
  const claim = await prisma.claim.create({
    data: { invoiceId: inv.id, policyId: policy.id, diagnosisCodes: data.diagnosisCodes.map((d) => d.toUpperCase()), controlNumber, x12, createdById: staff.id },
  })
  await audit(actorOf(staff), "CREATE", "Claim", claim.id, { invoiceId: inv.id })
  return Response.json({ data: claim }, { status: 201 })
}
