import { createHash } from "node:crypto"
import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"

// Tamper-evident audit log: each row's hash covers its content and the previous row's hash,
// so editing or deleting any past row breaks every hash after it.
// ponytail: detects tampering by anyone without app code access; for proof against DB admins,
// also ship hashes to write-once storage (S3 Object Lock) periodically.

type Entry = { actor: string; action: string; entity: string; entityId: number | null; ip: string | null; userAgent: string | null; details: unknown; createdAt: Date }

/** Stable JSON with sorted keys so the same row always hashes the same. */
function canonical(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v ?? null)
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`
  return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`).join(",")}}`
}

export const hashEntry = (prevHash: string, e: Entry) =>
  createHash("sha256")
    .update(prevHash + canonical({ ...e, createdAt: e.createdAt.toISOString() }))
    .digest("hex")

const GENESIS = "0".repeat(64)
const LOCK_KEY = 7_412_001 // arbitrary app-wide advisory lock id for the audit chain

export async function appendAudit(e: Omit<Entry, "createdAt">) {
  await prisma.$transaction(async (tx) => {
    // Serialize writers so two concurrent requests can't fork the chain.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${LOCK_KEY})`
    const last = await tx.auditLog.findFirst({ where: { hash: { not: null } }, orderBy: { id: "desc" }, select: { hash: true } })
    const prevHash = last?.hash ?? GENESIS
    const createdAt = new Date()
    const entry: Entry = { ...e, createdAt }
    await tx.auditLog.create({
      data: {
        ...e,
        details: e.details === null ? Prisma.JsonNull : (e.details as Prisma.InputJsonValue),
        createdAt,
        prevHash,
        hash: hashEntry(prevHash, entry),
      },
    })
  })
}

/** Walks the chain in id order. Rows written before v4 (no hash) are skipped. */
export async function verifyAuditChain() {
  let prev = GENESIS
  let checked = 0
  let cursor = 0
  for (;;) {
    const rows = await prisma.auditLog.findMany({ where: { id: { gt: cursor }, hash: { not: null } }, orderBy: { id: "asc" }, take: 1000 })
    if (!rows.length) return { ok: true as const, checked }
    for (const r of rows) {
      const expected = hashEntry(prev, { actor: r.actor, action: r.action, entity: r.entity, entityId: r.entityId, ip: r.ip, userAgent: r.userAgent, details: r.details, createdAt: r.createdAt })
      if (r.prevHash !== prev || r.hash !== expected) return { ok: false as const, checked, brokenAtId: r.id }
      prev = r.hash!
      checked++
      cursor = r.id
    }
  }
}
