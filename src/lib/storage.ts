import { createHash, createHmac, randomUUID } from "node:crypto"
import { connect } from "node:net"
import { prisma } from "@/lib/prisma"
import type { Category } from "@/lib/documents"

// Document bytes: S3-compatible object storage (AWS S3, Cloudflare R2, MinIO, …) when S3_BUCKET is
// set, otherwise the Document.data column. Optional ClamAV scan before anything is stored.
// No SDKs: SigV4 and the clamd INSTREAM protocol are both small.

const sha256hex = (b: string | Buffer) => createHash("sha256").update(b).digest("hex")
const hmac = (k: string | Buffer, v: string) => createHmac("sha256", k).update(v).digest()

export const s3Enabled = () => !!process.env.S3_BUCKET

/** AWS Signature V4 `Authorization` header for one request. Pure, so it's testable against AWS's published vectors. */
export function sigV4(opts: {
  method: string; url: URL; headers: Record<string, string>; payloadHash: string; amzDate: string
  region: string; accessKeyId: string; secretAccessKey: string; service?: string
}) {
  const { method, url, payloadHash, amzDate, region, accessKeyId, secretAccessKey, service = "s3" } = opts
  const headers = Object.fromEntries(Object.entries(opts.headers).map(([k, v]) => [k.toLowerCase(), v.trim()]))
  const names = Object.keys(headers).sort()
  const canonical = [method, url.pathname, url.searchParams.toString(), names.map((n) => `${n}:${headers[n]}\n`).join(""), names.join(";"), payloadHash].join("\n")
  const scope = `${amzDate.slice(0, 8)}/${region}/${service}/aws4_request`
  const toSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256hex(canonical)].join("\n")
  let key = hmac(`AWS4${secretAccessKey}`, amzDate.slice(0, 8))
  for (const part of [region, service, "aws4_request"]) key = hmac(key, part)
  return `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${scope}, SignedHeaders=${names.join(";")}, Signature=${createHmac("sha256", key).update(toSign).digest("hex")}`
}

async function s3(method: "PUT" | "GET" | "DELETE", key: string, body?: Buffer) {
  const endpoint = (process.env.S3_ENDPOINT ?? `https://s3.${process.env.S3_REGION ?? "us-east-1"}.amazonaws.com`).replace(/\/$/, "")
  const url = new URL(`${endpoint}/${process.env.S3_BUCKET}/${key}`) // path-style works on S3, R2 and MinIO
  const payloadHash = sha256hex(body ?? "")
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "")
  const headers: Record<string, string> = { host: url.host, "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate }
  if (method === "PUT" && process.env.S3_SSE) headers["x-amz-server-side-encryption"] = process.env.S3_SSE // e.g. AES256 or aws:kms
  headers.authorization = sigV4({
    method, url, headers, payloadHash, amzDate,
    region: process.env.S3_REGION ?? "us-east-1", accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "", secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
  })
  const sendHeaders = Object.fromEntries(Object.entries(headers).filter(([k]) => k !== "host")) // fetch sets Host itself
  const res = await fetch(url, { method, headers: sendHeaders, body: body ? new Uint8Array(body) : undefined })
  if (!res.ok && !(method === "DELETE" && res.status === 404)) throw new Error(`S3 ${method} failed: ${res.status} ${(await res.text()).slice(0, 200)}`)
  return res
}

/** Scans bytes with clamd (CLAMAV_HOST). Returns the virus name, or null if clean. Throws if the scanner is configured but unreachable (fail closed). */
export function scanForViruses(bytes: Uint8Array, timeoutMs = 15_000): Promise<string | null> {
  const host = process.env.CLAMAV_HOST
  if (!host) return Promise.resolve(null)
  return new Promise((resolve, reject) => {
    const sock = connect(Number(process.env.CLAMAV_PORT ?? 3310), host)
    let reply = ""
    sock.setTimeout(timeoutMs, () => sock.destroy(new Error("ClamAV timed out")))
    sock.on("error", reject)
    sock.on("data", (d) => (reply += d.toString()))
    sock.on("end", () => {
      const r = reply.replace(/\0/g, "").trim() // "stream: OK" | "stream: Eicar-Signature FOUND"
      if (r.endsWith("OK")) resolve(null)
      else if (r.endsWith("FOUND")) resolve(r.replace(/^stream:\s*/, "").replace(/\s*FOUND$/, ""))
      else reject(new Error(`ClamAV error: ${r}`))
    })
    sock.on("connect", () => {
      sock.write("zINSTREAM\0")
      for (let i = 0; i < bytes.length; i += 64 * 1024) {
        const chunk = bytes.subarray(i, i + 64 * 1024)
        const len = Buffer.alloc(4)
        len.writeUInt32BE(chunk.length)
        sock.write(len)
        sock.write(chunk)
      }
      sock.end(Buffer.alloc(4)) // zero-length chunk ends the stream
    })
  })
}

/** Fields to spread into prisma.document.create: either the bytes or an S3 key. */
export async function storeDocumentBytes(patientId: number, bytes: Uint8Array) {
  const sha256 = sha256hex(Buffer.from(bytes))
  const scanStatus = process.env.CLAMAV_HOST ? "CLEAN" : "SKIPPED"
  if (!s3Enabled()) return { data: new Uint8Array(bytes), storageKey: null, sha256, scanStatus }
  const storageKey = `documents/${patientId}/${randomUUID()}`
  await s3("PUT", storageKey, Buffer.from(bytes))
  return { data: null, storageKey, sha256, scanStatus }
}

export async function loadDocumentBytes(doc: { data: Uint8Array | null; storageKey: string | null }) {
  if (doc.data) return new Uint8Array(doc.data)
  if (!doc.storageKey) throw new Error("Document has no content")
  return new Uint8Array(await (await s3("GET", doc.storageKey)).arrayBuffer())
}

/** Best-effort object removal after the row is deleted. */
export async function deleteDocumentObjects(keys: (string | null)[]) {
  for (const key of keys) {
    if (key) await s3("DELETE", key).catch((e) => console.error("[storage] delete failed", key, (e as Error).message))
  }
}

/**
 * The one way documents get created: virus scan → store bytes → row. Staff uploads are pre-reviewed;
 * patient uploads (and forms patients sign) wait in the review queue.
 */
export async function saveDocument(input: {
  patientId: number; filename: string; mimeType: string; category: Category; bytes: Uint8Array
  uploadedByStaffId?: number; uploadedByPatient?: boolean
}) {
  let virus: string | null
  try {
    virus = await scanForViruses(input.bytes)
  } catch (e) {
    console.error("[storage] virus scan unavailable", (e as Error).message)
    return { error: "We couldn't scan this file right now. Please try again in a few minutes." } as const
  }
  if (virus) return { error: `This file was blocked by the virus scanner (${virus}).` } as const
  const stored = await storeDocumentBytes(input.patientId, input.bytes)
  const doc = await prisma.document.create({
    data: {
      patientId: input.patientId, filename: input.filename, mimeType: input.mimeType, size: input.bytes.length, category: input.category,
      uploadedByStaffId: input.uploadedByStaffId, uploadedByPatient: !!input.uploadedByPatient, ...stored,
      ...(input.uploadedByStaffId && { reviewedAt: new Date(), reviewedById: input.uploadedByStaffId }),
    },
    select: { id: true, filename: true },
  })
  return { doc } as const
}
