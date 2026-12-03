import webpush from "web-push"
import { prisma } from "@/lib/prisma"
import type { Role } from "@/config/roles"

// Payloads transit Apple/Google/Mozilla push services: never put PHI in them. Generic text + a link only.
export type PushPayload = { title: string; body: string; url: string; tag?: string }

let configured: boolean | null = null
function ready() {
  if (configured === null) {
    const { NEXT_PUBLIC_VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv, VAPID_SUBJECT: subject } = process.env
    configured = !!(pub && priv)
    if (configured) webpush.setVapidDetails(subject ?? "mailto:admin@example.com", pub!, priv!)
  }
  return configured
}

/** Best-effort fan-out. Expired subscriptions (404/410) are deleted. Never throws. */
export async function sendPush(to: { patientId: number } | { staffIds: number[] }, payload: PushPayload) {
  if (!ready()) return 0
  const subs = await prisma.pushSubscription.findMany({
    where: "patientId" in to ? { patientId: to.patientId } : { staffId: { in: to.staffIds } },
  })
  let sent = 0
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 60 * 60 * 24 })
        sent++
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {})
        else console.error("[push] send failed", status)
      }
    }),
  )
  return sent
}

/** Staff who should hear about patient-initiated activity. */
export async function staffIdsWith(roles: Role[]) {
  return (await prisma.staff.findMany({ where: { active: true, role: { in: roles } }, select: { id: true } })).map((s) => s.id)
}
