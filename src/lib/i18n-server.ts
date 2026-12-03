import { cookies } from "next/headers"
import { getPatientFromSession } from "@/lib/auth-guard"
import { LOCALE_COOKIE, isLocale, translator, type Locale } from "@/lib/i18n"

/** Signed-in patients use their saved language; others the cookie set on the login page. */
export async function getLocale(): Promise<Locale> {
  const patient = await getPatientFromSession()
  if (patient && isLocale(patient.account.locale)) return patient.account.locale
  const c = (await cookies()).get(LOCALE_COOKIE)?.value
  return isLocale(c) ? c : "en"
}

export async function getT() {
  const locale = await getLocale()
  return { locale, t: translator(locale) }
}
