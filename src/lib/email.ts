// Sends via Resend's HTTP API when RESEND_API_KEY is set; otherwise logs (dev).
// ponytail: no queue/retry; move to a job queue if email volume or reliability matters.
export async function sendEmail(to: string, subject: string, text: string) {
  const key = process.env.RESEND_API_KEY
  if (!key) {
    if (process.env.NODE_ENV === "production") console.error("[email] RESEND_API_KEY not set; email not sent")
    else console.info(`[email:dev] to=${to} subject="${subject}"\n${text}`)
    return
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM ?? "Mini EMR <no-reply@example.com>", to, subject, text }),
  })
  if (!res.ok) console.error("[email] send failed", res.status, await res.text())
}
