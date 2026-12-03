import { notifyPatient } from "@/lib/notify"

/** After signing: tell the patient when there's a visit summary for them to read. */
export async function onNoteSigned(note: { patientId: number; patientSummary: string | null }) {
  if (!note.patientSummary) return
  await notifyPatient(note.patientId, {
    push: { title: "New visit summary", body: "Your care team shared a summary of your visit.", url: "/health#visit-summaries" },
    sms: "Your care team shared a visit summary in your portal.",
  })
}
