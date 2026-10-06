// Upload rules shared by staff and patient uploads.

// Vercel serverless request bodies cap at 4.5 MB; stay under it with multipart overhead.
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024

export const CATEGORIES = ["LAB_REPORT", "IMAGING", "REFERRAL", "INSURANCE_CARD", "CONSENT", "ID", "OTHER"] as const
export type Category = (typeof CATEGORIES)[number]
export const CATEGORY_LABEL: Record<Category, string> = {
  LAB_REPORT: "Lab report", IMAGING: "Imaging", REFERRAL: "Referral", INSURANCE_CARD: "Insurance card",
  CONSENT: "Consent form", ID: "Photo ID", OTHER: "Other",
}

/** Identify the type from the bytes themselves; the filename and client-sent MIME are untrusted. */
export function sniffMime(b: Uint8Array): string | null {
  const starts = (...sig: number[]) => sig.every((v, i) => b[i] === v)
  if (starts(0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf" // %PDF-
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png"
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg"
  if (starts(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp"
  return null
}

/** Keeps a readable name but strips path separators and control/quote characters. */
export function safeFilename(name: string) {
  const cleaned = name.split(/[\\/]/).pop()!.replace(/[\u0000-\u001f"<>|:*?]/g, "").trim().slice(0, 150)
  return cleaned || "document"
}

/** Validates a multipart upload; returns bytes + sniffed type, or an error message. */
export async function readUpload(form: FormData) {
  const file = form.get("file")
  const category = String(form.get("category") ?? "OTHER")
  if (!(file instanceof File)) return { error: "No file uploaded" } as const
  if (file.size === 0) return { error: "The file is empty" } as const
  if (file.size > MAX_UPLOAD_BYTES) return { error: "Files must be 4 MB or smaller" } as const
  if (!(CATEGORIES as readonly string[]).includes(category)) return { error: "Unknown category" } as const
  const bytes = new Uint8Array(await file.arrayBuffer())
  const mimeType = sniffMime(bytes)
  if (!mimeType) return { error: "Only PDF, PNG, JPEG and WebP files are accepted" } as const
  return { bytes, mimeType, filename: safeFilename(file.name), size: file.size, category: category as Category } as const
}
