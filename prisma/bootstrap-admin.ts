// Idempotent: creates the first ADMIN from env if no active admin exists. Runs on every deploy.
// Env: ADMIN_EMAIL, ADMIN_PASSWORD, optional ADMIN_NAME.
import "dotenv/config"
import { PrismaClient } from "@prisma/client"
import bcrypt from "bcryptjs"

const prisma = new PrismaClient()

async function main() {
  if (await prisma.staff.count({ where: { role: "ADMIN", active: true } })) {
    console.log("[bootstrap] active admin exists; nothing to do")
    return
  }
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD
  if (!email || !password || password.length < 8) {
    console.warn("[bootstrap] no admin exists and ADMIN_EMAIL/ADMIN_PASSWORD (8+ chars) not set; skipping")
    return
  }
  await prisma.staff.upsert({
    where: { email },
    create: { email, name: process.env.ADMIN_NAME ?? "Administrator", role: "ADMIN", password: await bcrypt.hash(password, 12) },
    update: { role: "ADMIN", active: true },
  })
  console.log(`[bootstrap] admin ready: ${email}`)
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
