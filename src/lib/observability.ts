import { randomUUID } from "node:crypto"

// Structured JSON logs (one line per event, easy to ship to any log store) and error reports to
// Sentry over its HTTP envelope API (no SDK). Reports carry the route *template*, error type and
// stack only: no URLs with ids, query strings, headers, bodies or user data.

export function log(level: "info" | "warn" | "error", event: string, fields: Record<string, unknown> = {}) {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, event, ...fields })
  if (level === "error") console.error(line)
  else if (level === "warn") console.warn(line)
  else console.info(line)
}

/** https://<key>@<host>/<project> → envelope endpoint + auth header. */
export function parseDsn(dsn: string | undefined) {
  if (!dsn) return null
  try {
    const u = new URL(dsn)
    const project = u.pathname.replace(/^\//, "")
    if (!u.username || !project) return null
    return { url: `${u.protocol}//${u.host}/api/${project}/envelope/`, key: u.username }
  } catch {
    return null
  }
}

// Strip anything that looks like an email, long digit run (phone/MRN/card) from free text.
export const scrub = (s: string) => s.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]").replace(/\d{6,}/g, "[number]")

export async function reportError(err: unknown, tags: Record<string, string>) {
  const e = err instanceof Error ? err : new Error(String(err))
  const digest = typeof err === "object" && err && "digest" in err ? String((err as { digest: unknown }).digest) : undefined
  log("error", "request_error", { ...tags, type: e.name, message: scrub(e.message), digest })

  const dsn = parseDsn(process.env.SENTRY_DSN)
  if (!dsn) return
  const eventId = randomUUID().replace(/-/g, "")
  const event = {
    event_id: eventId,
    timestamp: Date.now() / 1000,
    platform: "node",
    level: "error",
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
    release: process.env.npm_package_version,
    tags: { ...tags, ...(digest && { digest }) },
    exception: { values: [{ type: e.name, value: scrub(e.message), stacktrace: { frames: (e.stack ?? "").split("\n").slice(1, 30).reverse().map((l) => ({ function: l.trim() })) } }] },
  }
  const body = [JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString() }), JSON.stringify({ type: "event" }), JSON.stringify(event)].join("\n")
  try {
    await fetch(dsn.url, {
      method: "POST",
      headers: { "Content-Type": "application/x-sentry-envelope", "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${dsn.key}, sentry_client=mini-emr/1.0` },
      body,
      signal: AbortSignal.timeout(3000),
    })
  } catch {
    // Never let error reporting cause another error.
  }
}
