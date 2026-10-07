import { createHmac } from "node:crypto"
import { addMinutes, subMinutes } from "date-fns"

export const JOIN_EARLY_MIN = 15
export const JOIN_LATE_MIN = 30

/** Stable room id for one occurrence of one appointment. Access is checked server-side; this isn't a secret. */
export const roomId = (appointmentId: number, occurrenceAt: Date) => `${appointmentId}-${occurrenceAt.getTime()}`

export function parseRoom(room: string) {
  const m = /^(\d+)-(\d+)$/.exec(room)
  return m ? { appointmentId: Number(m[1]), occurrenceAt: new Date(Number(m[2])) } : null
}

/** Joinable from 15 min before start until 30 min after the scheduled end. */
export function joinWindow(occurrenceAt: Date, durationMinutes: number) {
  return { opens: subMinutes(occurrenceAt, JOIN_EARLY_MIN), closes: addMinutes(occurrenceAt, durationMinutes + JOIN_LATE_MIN) }
}

export function canJoinNow(occurrenceAt: Date, durationMinutes: number, now = new Date()) {
  const { opens, closes } = joinWindow(occurrenceAt, durationMinutes)
  return now >= opens && now <= closes
}

export const TURN_CREDENTIAL_TTL_SEC = 4 * 60 * 60

/**
 * ICE servers for one call. With TURN_SECRET + TURN_URLS (coturn `use-auth-secret`), issues short-lived
 * credentials per the TURN REST scheme: username "<expiry>:<tag>", password base64(HMAC-SHA1(secret, username)).
 * Credentials expire, so leaking one doesn't give anyone a free relay. Static TURN_USERNAME/CREDENTIAL still work.
 */
export function iceServers(tag = "visit", now = Date.now()): RTCIceServer[] {
  const servers: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }]
  const urls = (process.env.TURN_URLS ?? process.env.TURN_URL ?? "").split(",").map((u) => u.trim()).filter(Boolean)
  if (!urls.length) return servers
  if (process.env.TURN_SECRET) {
    const username = `${Math.floor(now / 1000) + TURN_CREDENTIAL_TTL_SEC}:${tag.replace(/[^a-zA-Z0-9-]/g, "")}`
    const credential = createHmac("sha1", process.env.TURN_SECRET).update(username).digest("base64")
    servers.push({ urls, username, credential })
  } else if (process.env.TURN_USERNAME) {
    servers.push({ urls, username: process.env.TURN_USERNAME, credential: process.env.TURN_CREDENTIAL })
  }
  return servers
}
