import { cache } from "react"
import { prisma } from "@/lib/prisma"
import { BRAND } from "@/config/brand"

/** The practice settings singleton, created with defaults on first read. Cached per request. */
export const getSettings = cache(async () =>
  prisma.practiceSettings.upsert({ where: { id: 1 }, create: { id: 1, name: BRAND.name }, update: {}, omit: { logo: true } }),
)

export const practiceAddress = (s: { addressLine: string; city: string; state: string; zip: string }) =>
  [s.addressLine, [s.city, [s.state, s.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ")].filter(Boolean).join(", ")
