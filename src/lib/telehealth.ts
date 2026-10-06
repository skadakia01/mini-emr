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

// STUN works for most networks. ponytail: without TURN, ~10–20% of calls behind strict/symmetric NAT
// won't connect; set TURN_URL/USERNAME/CREDENTIAL (e.g. coturn or a managed TURN) to cover them.
export function iceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }]
  if (process.env.TURN_URL) {
    servers.push({ urls: process.env.TURN_URL, username: process.env.TURN_USERNAME, credential: process.env.TURN_CREDENTIAL })
  }
  return servers
}
