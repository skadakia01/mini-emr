import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { invoiceNumber } from "@/lib/billing"

/** Creates an invoice with the next INV-<year>-<seq> number; retries on the rare concurrent collision. */
export async function createNumberedInvoice(data: Omit<Prisma.InvoiceUncheckedCreateInput, "number">) {
  const year = new Date().getFullYear()
  // Sequence = count for the year + 1; the unique constraint catches the rare concurrent collision.
  for (let attempt = 0; attempt < 5; attempt++) {
    const seq = (await prisma.invoice.count({ where: { number: { startsWith: `INV-${year}-` } } })) + 1 + attempt
    try {
      return await prisma.invoice.create({ data: { ...data, number: invoiceNumber(year, seq) } })
    } catch (e) {
      if ((e as { code?: string }).code !== "P2002") throw e
    }
  }
  return null
}
