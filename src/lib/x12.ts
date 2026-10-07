// ANSI X12 837P (005010X222A1) professional claim generator.
// Covers the common case: one billing provider, subscriber = patient, one claim per transaction.
// ponytail: dependents (subscriber ≠ patient), rendering-provider loops and secondary payers aren't emitted yet.

export type Address = { line: string; city: string; state: string; zip: string }

/** "120 Market St, San Francisco, CA 94105" → parts, or null when it can't be parsed. */
export function parseUsAddress(s: string | null | undefined): Address | null {
  const m = /^(.+?),\s*([^,]+?),\s*([A-Za-z]{2})\s+(\d{5}(?:-?\d{4})?)\s*$/.exec(s ?? "")
  return m ? { line: m[1], city: m[2], state: m[3].toUpperCase(), zip: m[4].replace("-", "") } : null
}

/** Strips X12 delimiters and control chars; X12 text is upper case. */
const clean = (v: string | number | null | undefined, max = 60) =>
  String(v ?? "").replace(/[*~:^\r\n]/g, " ").replace(/\s+/g, " ").trim().toUpperCase().slice(0, max)
const money = (cents: number) => (cents / 100).toFixed(2).replace(/\.00$/, "")
const d8 = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "")
const pad = (s: string, n: number) => s.padEnd(n, " ").slice(0, n)

export type ClaimInput = {
  controlNumber: string // ≤ 20 chars, unique per claim
  interchangeNumber: number // 1..999999999
  senderId: string
  receiverId: string
  receiverName: string
  provider: { name: string; npi: string; taxId: string; address: Address; phone?: string | null }
  patient: { firstName: string; lastName: string; dateOfBirth: Date; address: Address }
  policy: { payerName: string; payerId: string; memberId: string; groupNumber?: string | null }
  diagnosisCodes: string[] // ICD-10, first = primary
  placeOfService: string // "11" office, "10" telehealth at home, "02" telehealth other
  lines: { code: string; quantity: number; unitPriceCents: number; serviceDate: Date }[]
  createdAt: Date
}

export function claimProblems(c: Omit<ClaimInput, "controlNumber" | "interchangeNumber" | "senderId" | "receiverId" | "receiverName" | "createdAt">) {
  const p: string[] = []
  if (!/^\d{10}$/.test(c.provider.npi)) p.push("Practice NPI (10 digits) is missing in Settings")
  if (!/^\d{9}$/.test(c.provider.taxId.replace("-", ""))) p.push("Practice tax ID (EIN) is missing in Settings")
  if (!c.provider.address.line || !c.provider.address.city || !c.provider.address.state || !/^\d{5}/.test(c.provider.address.zip)) p.push("Practice address is incomplete in Settings")
  if (!c.policy.payerId) p.push("The insurance policy has no clearinghouse payer ID")
  if (!c.diagnosisCodes.length) p.push("Add at least one ICD-10 diagnosis code")
  if (c.diagnosisCodes.length > 12) p.push("At most 12 diagnosis codes")
  if (!c.lines.length || c.lines.some((l) => !/^[A-Z0-9]{5}$/i.test(l.code))) p.push("Every invoice line needs a 5-character CPT/HCPCS code")
  return p
}

export function build837P(c: ClaimInput): string {
  const now = c.createdAt
  const yymmdd = d8(now).slice(2)
  const hhmm = now.toISOString().slice(11, 16).replace(":", "")
  const isa13 = String(c.interchangeNumber).padStart(9, "0")
  const total = c.lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0)
  const dx = c.diagnosisCodes.map((d) => clean(d).replace(".", ""))
  const pointers = dx.slice(0, 4).map((_, i) => i + 1).join(":")

  const tx: string[] = [
    `ST*837*0001*005010X222A1`,
    `BHT*0019*00*${clean(c.controlNumber, 30)}*${d8(now)}*${hhmm}*CH`,
    `NM1*41*2*${clean(c.provider.name)}*****46*${clean(c.senderId, 80)}`,
    `PER*IC*${clean(c.provider.name, 60)}*TE*${(c.provider.phone ?? "").replace(/\D/g, "") || "0000000000"}`,
    `NM1*40*2*${clean(c.receiverName)}*****46*${clean(c.receiverId, 80)}`,
    `HL*1**20*1`,
    `NM1*85*2*${clean(c.provider.name)}*****XX*${c.provider.npi}`,
    `N3*${clean(c.provider.address.line, 55)}`,
    `N4*${clean(c.provider.address.city, 30)}*${c.provider.address.state}*${c.provider.address.zip}`,
    `REF*EI*${c.provider.taxId.replace("-", "")}`,
    `HL*2*1*22*0`,
    `SBR*P*18*${clean(c.policy.groupNumber, 50)}******CI`,
    `NM1*IL*1*${clean(c.patient.lastName)}*${clean(c.patient.firstName, 35)}****MI*${clean(c.policy.memberId, 80)}`,
    `N3*${clean(c.patient.address.line, 55)}`,
    `N4*${clean(c.patient.address.city, 30)}*${c.patient.address.state}*${c.patient.address.zip}`,
    `DMG*D8*${d8(c.patient.dateOfBirth)}*U`,
    `NM1*PR*2*${clean(c.policy.payerName)}*****PI*${clean(c.policy.payerId, 80)}`,
    `CLM*${clean(c.controlNumber, 38)}*${money(total)}***${c.placeOfService}:B:1*Y*A*Y*Y`,
    `HI*${dx.map((d, i) => `${i ? "ABF" : "ABK"}:${d}`).join("*")}`,
    ...c.lines.flatMap((l, i) => [
      `LX*${i + 1}`,
      `SV1*HC:${clean(l.code, 48)}*${money(l.quantity * l.unitPriceCents)}*UN*${l.quantity}***${pointers}`,
      `DTP*472*D8*${d8(l.serviceDate)}`,
    ]),
  ]
  tx.push(`SE*${tx.length + 1}*0001`)

  return [
    `ISA*00*${pad("", 10)}*00*${pad("", 10)}*ZZ*${pad(clean(c.senderId, 15), 15)}*ZZ*${pad(clean(c.receiverId, 15), 15)}*${yymmdd}*${hhmm}*^*00501*${isa13}*0*P*:`,
    `GS*HC*${clean(c.senderId, 15)}*${clean(c.receiverId, 15)}*${d8(now)}*${hhmm}*${c.interchangeNumber}*X*005010X222A1`,
    ...tx,
    `GE*1*${c.interchangeNumber}`,
    `IEA*1*${isa13}`,
  ].join("~\n") + "~\n"
}
