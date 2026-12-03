import { createHash } from "node:crypto"
import { gunzipSync, gzipSync } from "node:zlib"
import { prisma } from "@/lib/prisma"
import { open, seal } from "@/lib/crypto-box"

// Logical, encrypted, whole-database backup (JSON → gzip → AES-256-GCM).
// ponytail: holds everything in memory, fine to a few hundred MB. For larger databases use the
// pg_dump sidecar in docker-compose.prod.yml (which this complements, not replaces).

export const BACKUP_VERSION = 1
const MAGIC = Buffer.from("MEMRBK1")

// Parent tables before children so restore can insert in this order and delete in reverse.
// TelehealthSignal and RateLimit are ephemeral and BackupRecord is operational history; all excluded.
// Documents kept in object storage (S3) are referenced by key only: back the bucket up separately
// (enable versioning).
// AuditLog is exported but never rolled back (see restoreBackup).
export const TABLES = [
  "practiceSettings", "location", "staff", "patient", "providerSchedule", "timeOff", "patientProxy",
  "appointment", "appointmentOutcome", "appointmentReminder", "checkIn",
  "prescription", "refillRequest", "allergy", "clinicalNote", "problem", "vital", "labOrder", "labResult", "immunization",
  "screening", "document", "formSubmission", "insurancePolicy", "invoice", "invoiceLine", "payment", "paymentPlan", "claim", "messageThread",
  "message", "task", "passwordResetToken", "pushSubscription", "waitlistSignup", "auditLog",
] as const
type Table = (typeof TABLES)[number]
type Delegate = { findMany: (a?: object) => Promise<Record<string, unknown>[]>; createMany: (a: { data: object[] }) => Promise<unknown>; deleteMany: () => Promise<unknown> }
const model = (client: unknown, t: Table) => (client as Record<Table, Delegate>)[t]

// Bytes columns become {"$bytes": base64} so JSON round-trips them.
const encodeRow = (r: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v instanceof Uint8Array ? { $bytes: Buffer.from(v).toString("base64") } : v]))
const decodeRow = (r: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v && typeof v === "object" && "$bytes" in v ? Buffer.from((v as { $bytes: string }).$bytes, "base64") : v]))

async function latestMigration() {
  const rows = await prisma.$queryRaw<{ migration_name: string }[]>`SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL ORDER BY migration_name DESC LIMIT 1`
  return rows[0]?.migration_name ?? "unknown"
}

export async function createBackup() {
  const tables: Record<string, unknown[]> = {}
  const counts: Record<string, number> = {}
  for (const t of TABLES) {
    const rows = await model(prisma, t).findMany({ orderBy: { id: "asc" } })
    tables[t] = rows.map(encodeRow)
    counts[t] = rows.length
  }
  const json = JSON.stringify({ version: BACKUP_VERSION, createdAt: new Date().toISOString(), migration: await latestMigration(), tables })
  const file = Buffer.concat([MAGIC, seal(gzipSync(json))])
  return { file, counts, sha256: createHash("sha256").update(file).digest("hex") }
}

export function readBackup(file: Buffer) {
  if (!file.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error("Not a Mini EMR backup file")
  let plain: Buffer
  try {
    plain = gunzipSync(open(file.subarray(MAGIC.length)))
  } catch {
    throw new Error("Can't decrypt this backup: it's corrupted or was made with a different ENCRYPTION_KEY")
  }
  const data = JSON.parse(plain.toString("utf8")) as { version: number; createdAt: string; migration: string; tables: Record<string, Record<string, unknown>[]> }
  if (data.version !== BACKUP_VERSION) throw new Error(`Unsupported backup version ${data.version}`)
  return data
}

/** Replaces ALL data with the backup's, atomically. Schema must match (same latest migration). */
export async function restoreBackup(file: Buffer) {
  const data = readBackup(file)
  const current = await latestMigration()
  if (data.migration !== current) {
    throw new Error(`Backup is from schema "${data.migration}" but this database is "${current}". Restore into a deployment at the same version.`)
  }
  const counts: Record<string, number> = {}
  await prisma.$transaction(
    async (tx) => {
      // The audit trail is append-only: a restore must never erase what happened since the backup.
      // Its rows are only imported into an empty audit log (rebuilding a lost database).
      const importAudit = (await tx.auditLog.count()) === 0
      const replaced = TABLES.filter((t) => t !== "auditLog")
      // TRUNCATE in one statement avoids FK ordering issues.
      await tx.$executeRawUnsafe(`TRUNCATE ${["TelehealthSignal", ...replaced.map(pascal)].map((n) => `"${n}"`).join(", ")}`)
      for (const t of TABLES) {
        if (t === "auditLog" && !importAudit) { counts[t] = 0; continue }
        const rows = (data.tables[t] ?? []).map(decodeRow)
        for (let i = 0; i < rows.length; i += 1000) await model(tx, t).createMany({ data: rows.slice(i, i + 1000) })
        counts[t] = rows.length
        // Keep autoincrement ahead of restored ids.
        await tx.$executeRawUnsafe(`SELECT setval(pg_get_serial_sequence('"${pascal(t)}"', 'id'), GREATEST((SELECT COALESCE(MAX(id), 0) FROM "${pascal(t)}"), 1), (SELECT COUNT(*) > 0 FROM "${pascal(t)}"))`)
      }
    },
    { timeout: 300_000, maxWait: 10_000 },
  )
  return { counts, backupCreatedAt: data.createdAt }
}

const pascal = (t: string) => t[0].toUpperCase() + t.slice(1)
