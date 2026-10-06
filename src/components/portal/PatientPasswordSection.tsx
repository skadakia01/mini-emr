"use client"

import { signOut } from "next-auth/react"
import ChangePasswordForm from "@/components/shared/ChangePasswordForm"

// The server invalidates every session on change, so sign this one out cleanly too.
export default function PatientPasswordSection() {
  return <ChangePasswordForm endpoint="/api/portal/password" onChanged={() => signOut({ callbackUrl: "/login?notice=pw-changed" })} />
}
