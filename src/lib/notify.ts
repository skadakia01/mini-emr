import { prisma } from "@/lib/prisma"
import { sendEmail } from "@/lib/email"
import { sendPush, type PushPayload } from "@/lib/push"
import { BRAND } from "@/config/brand"

// One entry point for telling a patient something, honouring their channel preferences.
// SMS and push leave our systems through third parties: keep them generic (no diagnoses, results,
// medication names). Email may carry appointment logistics, never clinical detail.

export const smsEnabled = () => !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && (process.env.TWILIO_FROM || process.env.TWILIO_MESSAGING_SERVICE_SID))

/** US-centric E.164 normalisation: (415) 555-0100 → +14155550100. Returns null when it can't tell. */
export function toE164(phone: string | null | undefined) {
  if (!phone) return null
  const trimmed = phone.trim()
  const digits = trimmed.replace(/\D/g, "")
  if (trimmed.startsWith("+") && digits.length >= 8 && digits.length <= 15) return `+${digits}`
  if (digits.length === 10) return `+1${digits}`
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`
  return null
}

export async function sendSms(to: string, body: string) {
  if (!smsEnabled()) {
    if (process.env.NODE_ENV !== "production") console.info(`[sms:dev] to=${to} ${body}`)
    return false
  }
  const sid = process.env.TWILIO_ACCOUNT_SID!
  const form = new URLSearchParams({ To: to, Body: body })
  if (process.env.TWILIO_MESSAGING_SERVICE_SID) form.set("MessagingServiceSid", process.env.TWILIO_MESSAGING_SERVICE_SID)
  else form.set("From", process.env.TWILIO_FROM!)
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64")}` },
    body: form,
  })
  if (!res.ok) console.error("[sms] send failed", res.status, (await res.text()).slice(0, 300))
  return res.ok
}

export type PatientNotice = {
  push: PushPayload
  /** Omit to skip email for this notice. */
  email?: { subject: string; text: string }
  /** Generic one-liner; the brand name and portal link are added. Omit to skip SMS. */
  sms?: string
}

/** Best-effort fan-out over the patient's chosen channels. Never throws. */
export async function notifyPatient(patientId: number, notice: PatientNotice) {
  try {
    const p = await prisma.patient.findUnique({ where: { id: patientId }, select: { email: true, phone: true, notifyEmail: true, notifySms: true, notifyPush: true } })
    if (!p) return
    const portal = process.env.NEXTAUTH_URL ?? ""
    await Promise.all([
      p.notifyPush ? sendPush({ patientId }, notice.push) : null,
      p.notifyEmail && notice.email ? sendEmail(p.email, notice.email.subject, notice.email.text) : null,
      p.notifySms && notice.sms && toE164(p.phone) ? sendSms(toE164(p.phone)!, `${BRAND.name}: ${notice.sms}${portal ? ` ${portal}${notice.push.url}` : ""} Reply STOP to opt out.`) : null,
    ])
  } catch (e) {
    console.error("[notify] failed", (e as Error).message)
  }
}
