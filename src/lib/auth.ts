import { NextAuthOptions } from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { audit, rateLimit } from "@/lib/api"
import { DUMMY_HASH } from "@/lib/passwords"
import { CLEAR_LOCKOUT, LOCKED_MESSAGE, afterFailedLogin, isLocked } from "@/lib/lockout"



export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 60 * 60 * 8 }, // 8h — PHI shouldn't sit behind a 30-day token
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) return null
        const email = credentials.email.trim().toLowerCase()
        const ip = String(req?.headers?.["x-forwarded-for"] ?? "unknown").split(",")[0].trim()
        if (!(await rateLimit(`patient-login:${ip}`, 10))) throw new Error("Too many attempts. Try again in 15 minutes.")

        const patient = await prisma.patient.findUnique({ where: { email } })
        // Compare against a dummy hash when the user doesn't exist so timing doesn't reveal valid emails.
        const ok = await bcrypt.compare(credentials.password, patient?.password ?? DUMMY_HASH)
        if (patient && isLocked(patient)) {
          await audit("anonymous", "LOGIN_LOCKED", "PatientSession", patient.id)
          throw new Error(LOCKED_MESSAGE)
        }
        if (!patient || !ok) {
          if (patient) {
            const { data, locked } = afterFailedLogin(patient.failedLogins)
            await prisma.patient.update({ where: { id: patient.id }, data })
            if (locked) await audit("system", "ACCOUNT_LOCKED", "Patient", patient.id)
          }
          await audit("anonymous", "LOGIN_FAILED", "PatientSession", patient?.id)
          return null
        }
        if (patient.failedLogins > 0) await prisma.patient.update({ where: { id: patient.id }, data: CLEAR_LOCKOUT })
        await audit(`patient:${patient.id}`, "LOGIN", "PatientSession", patient.id)

        return {
          id: String(patient.id),
          firstName: patient.firstName,
          lastName: patient.lastName,
          email: patient.email,
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.firstName = user.firstName
        token.lastName = user.lastName
        token.loginAt = Date.now()
      }
      return token
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string
        session.user.firstName = token.firstName as string
        session.user.lastName = token.lastName as string
        session.loginAt = token.loginAt
      }
      return session
    },
  },
  pages: {
    signIn: "/login",
  },
}
