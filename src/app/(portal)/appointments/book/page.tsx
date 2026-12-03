import Link from "next/link"
import { ChevronLeft, MapPin, Video } from "lucide-react"
import { requirePatient } from "@/lib/auth-guard"
import { getT } from "@/lib/i18n-server"
import { formatDateFor } from "@/lib/i18n"
import { bookableProviders, practiceTz, providerSlots } from "@/lib/booking"
import { parseId } from "@/lib/api"
import BookSlotButton from "@/components/portal/BookSlotButton"

export const dynamic = "force-dynamic"
export const metadata = { title: "Book a visit" }

export default async function BookPage({ searchParams }: { searchParams: Promise<{ provider?: string; type?: string }> }) {
  await requirePatient()
  const { t, locale } = await getT()
  const sp = await searchParams
  const providers = await bookableProviders()
  const visitType = sp.type === "TELEHEALTH" ? "TELEHEALTH" : "IN_PERSON"
  // Only providers whose hours include this visit type.
  const offering = providers.filter((p) => p.schedules.some((s) => !s.visitType || s.visitType === visitType))
  const providerId = parseId(sp.provider ?? "") ?? offering[0]?.id
  const result = providerId && offering.some((p) => p.id === providerId) ? await providerSlots(providerId, visitType) : null

  const tz = practiceTz()
  const days = new Map<string, NonNullable<typeof result>["slots"]>()
  for (const s of result?.slots ?? []) {
    const key = formatDateFor(locale, s.start, { weekday: "long", month: "long", day: "numeric" }, tz)
    days.set(key, [...(days.get(key) ?? []), s])
  }
  const pill = (active: boolean) => `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium border transition-colors ${active ? "border-primary bg-primary/10 text-primary" : "border-border bg-card hover:bg-muted"}`
  const href = (p: Record<string, string | number | undefined>) => `/appointments/book?${new URLSearchParams(Object.entries({ type: visitType, provider: providerId, ...p }).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]))}`
  const labels = { confirmTitle: t("book.confirmTitle"), reason: t("book.reason"), reasonHint: t("book.reasonHint"), confirm: t("book.confirm"), cancel: t("book.cancel") }

  return (
    <div className="space-y-6">
      <Link href="/appointments" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="w-4 h-4" /> {t("appt.title")}</Link>
      <div>
        <h1 className="text-2xl font-bold text-foreground">{t("book.title")}</h1>
        <p className="text-sm text-muted-foreground mt-1">{t("book.intro")}</p>
      </div>

      {providers.length === 0 ? (
        <p className="bg-card border border-border rounded-xl p-8 text-center text-sm text-muted-foreground">{t("book.noProviders")}</p>
      ) : (
        <>
          <section aria-labelledby="book-type" className="space-y-2">
            <h2 id="book-type" className="text-sm font-semibold text-foreground">{t("book.type")}</h2>
            <div className="flex flex-wrap gap-2">
              <Link href={href({ type: "IN_PERSON", provider: undefined })} className={pill(visitType === "IN_PERSON")} aria-current={visitType === "IN_PERSON" ? "true" : undefined}><MapPin className="w-4 h-4" aria-hidden /> {t("book.inPerson")}</Link>
              <Link href={href({ type: "TELEHEALTH", provider: undefined })} className={pill(visitType === "TELEHEALTH")} aria-current={visitType === "TELEHEALTH" ? "true" : undefined}><Video className="w-4 h-4" aria-hidden /> {t("book.video")}</Link>
            </div>
          </section>

          <section aria-labelledby="book-provider" className="space-y-2">
            <h2 id="book-provider" className="text-sm font-semibold text-foreground">{t("book.provider")}</h2>
            <div className="flex flex-wrap gap-2">
              {offering.map((p) => (
                <Link key={p.id} href={href({ provider: p.id })} className={pill(p.id === providerId)} aria-current={p.id === providerId ? "true" : undefined}>{p.name}</Link>
              ))}
            </div>
          </section>

          <section aria-labelledby="book-time" className="space-y-4">
            <h2 id="book-time" className="text-sm font-semibold text-foreground">{t("book.pickTime")}</h2>
            {!result || result.slots.length === 0 ? (
              <p className="bg-card border border-border rounded-xl p-8 text-center text-sm text-muted-foreground">{t("book.noSlots")}</p>
            ) : (
              [...days.entries()].map(([day, slots]) => (
                <div key={day} className="bg-card border border-border rounded-xl shadow-sm p-4">
                  <p className="text-sm font-semibold text-foreground mb-3">{day}</p>
                  <div className="flex flex-wrap gap-2">
                    {slots.map((s) => {
                      const slotTz = (s.locationId && result.locations.get(s.locationId)?.timezone) || tz
                      const time = formatDateFor(locale, s.start, { hour: "numeric", minute: "2-digit" }, slotTz)
                      const where = s.locationId ? result.locations.get(s.locationId)?.name : visitType === "TELEHEALTH" ? t("book.video") : null
                      return (
                        <BookSlotButton
                          key={+s.start}
                          providerId={result.provider.id}
                          start={s.start.toISOString()}
                          visitType={visitType}
                          timeLabel={time}
                          summary={`${result.provider.name} · ${day}, ${time}${where ? ` · ${where}` : ""} · ${result.provider.slotMinutes} min`}
                          labels={labels}
                        />
                      )
                    })}
                  </div>
                </div>
              ))
            )}
          </section>
        </>
      )}
    </div>
  )
}
