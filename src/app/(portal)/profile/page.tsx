import { format } from "date-fns"
import { requirePatient } from "@/lib/auth-guard"
import ProfileForm from "@/components/portal/ProfileForm"
import PatientPasswordSection from "@/components/portal/PatientPasswordSection"
import { AlertTriangle } from "lucide-react"
import PushToggle from "@/components/shared/PushToggle"

export const dynamic = "force-dynamic"
export const metadata = { title: "Profile" }

export default async function ProfilePage() {
  const patient = await requirePatient()
  const card = "bg-card border border-border rounded-2xl shadow-sm p-6"
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <h1 className="text-xl font-bold text-foreground">My profile</h1>

      <section className={card}>
        <h2 className="text-base font-semibold text-foreground mb-4">Personal details</h2>
        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm mb-2">
          <div><dt className="text-muted-foreground">Name</dt><dd className="font-medium text-foreground">{patient.firstName} {patient.lastName}</dd></div>
          <div><dt className="text-muted-foreground">Email</dt><dd className="font-medium text-foreground break-all">{patient.email}</dd></div>
          <div><dt className="text-muted-foreground">Date of birth</dt><dd className="font-medium text-foreground">{patient.dateOfBirth ? format(patient.dateOfBirth, "MMM d, yyyy") : "—"}</dd></div>
        </dl>
        <p className="text-xs text-muted-foreground">To change your name, email or date of birth, please contact the office.</p>
      </section>

      <section className={card}>
        <h2 className="text-base font-semibold text-foreground mb-4">Contact information</h2>
        <ProfileForm phone={patient.phone ?? ""} address={patient.address ?? ""} />
      </section>

      <section className={card}>
        <h2 className="text-base font-semibold text-foreground mb-1 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-500" /> Allergies on file
        </h2>
        <p className="text-xs text-muted-foreground mb-3">If anything here is wrong or missing, tell your care team at your next visit.</p>
        {patient.allergies.length === 0 ? (
          <p className="text-sm text-muted-foreground">No known allergies recorded.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {patient.allergies.map((a) => (
              <li key={a.id} className="text-sm px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-500/15 text-red-800 dark:text-red-300">
                <strong>{a.substance}</strong> · {a.severity.toLowerCase()}{a.reaction ? ` (${a.reaction})` : ""}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={card}>
        <h2 className="text-base font-semibold text-foreground mb-1">Privacy</h2>
        <p className="text-sm text-muted-foreground">See every time staff opened your chart or documents. <a href="/access-log" className="font-medium text-primary hover:underline">View access history →</a></p>
      </section>

      <section className={card}>
        <h2 className="text-base font-semibold text-foreground mb-1">Notifications</h2>
        <p className="text-sm text-muted-foreground mb-4">Get an alert on this device for new messages, test results, refill updates and appointment reminders.</p>
        <PushToggle />
      </section>

      <section className={card}>
        <h2 className="text-base font-semibold text-foreground mb-1">Change password</h2>
        <p className="text-sm text-muted-foreground mb-4">You&apos;ll be signed out everywhere and asked to sign in again.</p>
        <PatientPasswordSection />
      </section>
    </div>
  )
}
