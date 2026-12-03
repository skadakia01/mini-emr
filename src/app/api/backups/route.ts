import { NextRequest } from "next/server"
import { createHash } from "node:crypto"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, rateLimit, requireStaff, tooManyRequests } from "@/lib/api"
import { createBackup, restoreBackup } from "@/lib/backup"

export const maxDuration = 300

/** Download an encrypted full backup. */
export async function GET() {
  const { staff, denied } = await requireStaff("backup:manage")
  if (denied) return denied
  if (!(await rateLimit(`backup:${staff.id}`, 10, 60 * 60_000))) return tooManyRequests()
  const { file, counts, sha256 } = await createBackup()
  await prisma.backupRecord.create({ data: { kind: "EXPORT", staffId: staff.id, sizeBytes: file.length, sha256, counts } })
  await audit(actorOf(staff), "EXPORT", "Backup", null, { sizeBytes: file.length, sha256 })
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")
  return new Response(new Uint8Array(file), {
    headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="mini-emr-backup-${stamp}.memr"`, "Cache-Control": "no-store" },
  })
}

/** Restore: replaces ALL data. Requires typing RESTORE. */
export async function POST(request: NextRequest) {
  const { staff, denied } = await requireStaff("backup:manage")
  if (denied) return denied
  const form = await request.formData()
  if (form.get("confirm") !== "RESTORE") return Response.json({ error: 'Type RESTORE to confirm' }, { status: 400 })
  const file = form.get("file")
  if (!(file instanceof File)) return Response.json({ error: "Choose a backup file" }, { status: 400 })
  const buf = Buffer.from(await file.arrayBuffer())
  const sha256 = createHash("sha256").update(buf).digest("hex")
  try {
    const { counts, backupCreatedAt } = await restoreBackup(buf)
    // Written after the restore so the history (and audit trail) survive it.
    await prisma.backupRecord.create({ data: { kind: "RESTORE", staffId: staff.id, sizeBytes: buf.length, sha256, counts } })
    await audit(actorOf(staff), "RESTORE", "Backup", null, { sha256, backupCreatedAt })
    return Response.json({ data: { counts, backupCreatedAt } })
  } catch (e) {
    await audit(actorOf(staff), "RESTORE_FAILED", "Backup", null, { sha256, reason: (e as Error).message.slice(0, 200) })
    return Response.json({ error: (e as Error).message }, { status: 400 })
  }
}
