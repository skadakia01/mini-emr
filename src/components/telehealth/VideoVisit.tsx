"use client"

import { useEffect, useRef, useState } from "react"
import { Mic, MicOff, PhoneOff, Video, VideoOff, Loader2, ShieldCheck } from "lucide-react"

type Role = "STAFF" | "PATIENT"
type Signal = { id: number; type: "hello" | "offer" | "answer" | "ice" | "bye"; payload: unknown }
type Status = "ready" | "starting" | "waiting" | "connecting" | "connected" | "ended" | "error"

/**
 * 1:1 WebRTC video. Media flows peer-to-peer (DTLS-SRTP encrypted); our server only relays signaling.
 * STAFF always makes the offer, PATIENT always answers, so there's no glare. A "hello" from the
 * patient (join or reload) makes staff (re)offer, so either side can drop and rejoin.
 */
export default function VideoVisit({ room, role, iceServers, otherName }: { room: string; role: Role; iceServers: RTCIceServer[]; otherName: string }) {
  const localVideo = useRef<HTMLVideoElement>(null)
  const remoteVideo = useRef<HTMLVideoElement>(null)
  const pc = useRef<RTCPeerConnection | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const cursor = useRef(0)
  const pendingIce = useRef<RTCIceCandidateInit[]>([])
  const alive = useRef(false)
  const [status, setStatus] = useState<Status>("ready")
  const [error, setError] = useState("")
  const [mic, setMic] = useState(true)
  const [cam, setCam] = useState(true)
  const [seconds, setSeconds] = useState(0)

  const api = `/api/telehealth/${room}/signals`
  const send = (type: Signal["type"], payload?: unknown, keepalive = false) =>
    fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, payload }), keepalive })

  function newPeer() {
    pc.current?.close()
    const peer = new RTCPeerConnection({ iceServers })
    stream.current?.getTracks().forEach((t) => peer.addTrack(t, stream.current!))
    peer.onicecandidate = (e) => { if (e.candidate) send("ice", e.candidate.toJSON()) }
    peer.ontrack = (e) => { if (remoteVideo.current) remoteVideo.current.srcObject = e.streams[0] }
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === "connected") setStatus("connected")
      else if (peer.connectionState === "failed" || peer.connectionState === "disconnected") setStatus("waiting")
    }
    pendingIce.current = []
    pc.current = peer
    return peer
  }

  async function offer() {
    setStatus("connecting")
    const peer = newPeer()
    await peer.setLocalDescription(await peer.createOffer())
    await send("offer", peer.localDescription)
  }

  async function flushIce() {
    for (const c of pendingIce.current.splice(0)) await pc.current?.addIceCandidate(c).catch(() => {})
  }

  async function handle(s: Signal) {
    if (s.type === "hello" && role === "STAFF") return offer()
    if (s.type === "offer" && role === "PATIENT") {
      setStatus("connecting")
      const peer = newPeer()
      await peer.setRemoteDescription(s.payload as RTCSessionDescriptionInit)
      await flushIce()
      await peer.setLocalDescription(await peer.createAnswer())
      return send("answer", peer.localDescription)
    }
    if (s.type === "answer" && role === "STAFF" && pc.current?.signalingState === "have-local-offer") {
      await pc.current.setRemoteDescription(s.payload as RTCSessionDescriptionInit)
      return flushIce()
    }
    if (s.type === "ice") {
      if (pc.current?.remoteDescription) await pc.current.addIceCandidate(s.payload as RTCIceCandidateInit).catch(() => {})
      else pendingIce.current.push(s.payload as RTCIceCandidateInit)
      return
    }
    if (s.type === "bye") {
      pc.current?.close()
      pc.current = null
      if (remoteVideo.current) remoteVideo.current.srcObject = null
      setStatus("waiting")
    }
  }

  async function start() {
    setStatus("starting")
    setError("")
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
    } catch {
      setStatus("error")
      setError("We couldn't access your camera or microphone. Allow access in your browser settings and try again.")
      return
    }
    if (localVideo.current) localVideo.current.srcObject = stream.current
    const res = await fetch(api)
    if (!res.ok) {
      setStatus("error")
      setError((await res.json().catch(() => ({}))).error ?? "Couldn't join the visit.")
      return
    }
    const { data, cursor: latest } = (await res.json()) as { data: Signal[]; cursor: number | null }
    cursor.current = latest ?? 0
    alive.current = true
    setStatus("waiting")
    // Staff: if the patient is already in the room (last hello after last bye), call now.
    const lastHello = Math.max(0, ...data.filter((s) => s.type === "hello").map((s) => s.id))
    const lastBye = Math.max(0, ...data.filter((s) => s.type === "bye").map((s) => s.id))
    await send("hello")
    if (role === "STAFF" && lastHello > lastBye) await offer()
    poll()
  }

  async function poll() {
    while (alive.current) {
      try {
        const res = await fetch(`${api}?after=${cursor.current}`)
        if (res.ok) {
          const { data } = (await res.json()) as { data: Signal[] }
          for (const s of data) {
            cursor.current = Math.max(cursor.current, s.id)
            await handle(s)
          }
        } else if (res.status === 425 || res.status === 410 || res.status === 403) {
          alive.current = false
          setStatus("ended")
          break
        }
      } catch {
        // transient network error: keep polling
      }
      await new Promise((r) => setTimeout(r, 1000))
    }
  }

  function hangUp() {
    alive.current = false
    send("bye", undefined, true)
    pc.current?.close()
    stream.current?.getTracks().forEach((t) => t.stop())
    setStatus("ended")
  }

  useEffect(() => {
    const onLeave = () => { if (alive.current) send("bye", undefined, true) }
    window.addEventListener("pagehide", onLeave)
    return () => {
      window.removeEventListener("pagehide", onLeave)
      onLeave()
      alive.current = false
      pc.current?.close()
      stream.current?.getTracks().forEach((t) => t.stop())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount/unmount only
  }, [])

  useEffect(() => {
    if (status !== "connected") return
    const t = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [status])

  const toggle = (kind: "audio" | "video") => {
    const track = kind === "audio" ? stream.current?.getAudioTracks()[0] : stream.current?.getVideoTracks()[0]
    if (!track) return
    track.enabled = !track.enabled
    if (kind === "audio") setMic(track.enabled)
    else setCam(track.enabled)
  }

  const label: Record<Status, string> = {
    ready: "Ready when you are", starting: "Starting camera…", waiting: `Waiting for ${otherName} to join…`,
    connecting: "Connecting…", connected: `Connected · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`,
    ended: "Visit ended", error: "Something went wrong",
  }
  const ctl = "flex h-12 w-12 items-center justify-center rounded-full transition-colors"

  return (
    <div className="space-y-4">
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-neutral-900">
        <video ref={remoteVideo} autoPlay playsInline className="h-full w-full object-cover" aria-label={`${otherName}'s video`} />
        {status !== "connected" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center text-white">
            {(status === "starting" || status === "connecting" || status === "waiting") && <Loader2 className="h-8 w-8 animate-spin opacity-80" />}
            <p className="text-lg font-semibold" role="status">{label[status]}</p>
            {error && <p className="max-w-sm text-sm text-white/80">{error}</p>}
            {(status === "ready" || status === "error") && (
              <button onClick={start} className="mt-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground">
                {status === "error" ? "Try again" : "Join video visit"}
              </button>
            )}
          </div>
        )}
        {status === "connected" && (
          <p className="absolute left-4 top-4 rounded-full bg-black/50 px-3 py-1 text-xs font-medium text-white" role="status">{label.connected}</p>
        )}
        <video
          ref={localVideo}
          autoPlay
          playsInline
          muted
          aria-label="Your video"
          className={`absolute bottom-4 right-4 aspect-video w-32 sm:w-48 rounded-xl border-2 border-white/30 bg-neutral-800 object-cover shadow-lg ${status === "ready" ? "hidden" : ""} ${cam ? "" : "opacity-30"}`}
        />
      </div>

      {status !== "ready" && status !== "ended" && status !== "error" && (
        <div className="flex items-center justify-center gap-3">
          <button onClick={() => toggle("audio")} aria-pressed={!mic} aria-label={mic ? "Mute microphone" : "Unmute microphone"} className={`${ctl} ${mic ? "bg-muted text-foreground hover:bg-muted/70" : "bg-red-600 text-white"}`}>
            {mic ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
          </button>
          <button onClick={() => toggle("video")} aria-pressed={!cam} aria-label={cam ? "Turn camera off" : "Turn camera on"} className={`${ctl} ${cam ? "bg-muted text-foreground hover:bg-muted/70" : "bg-red-600 text-white"}`}>
            {cam ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
          </button>
          <button onClick={hangUp} aria-label="Leave visit" className={`${ctl} w-16 bg-red-600 text-white hover:bg-red-700`}>
            <PhoneOff className="h-5 w-5" />
          </button>
        </div>
      )}
      <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5" /> Video and audio go directly between you and {otherName}, encrypted end-to-end, and are never recorded.
      </p>
    </div>
  )
}
