// Minimal text-only PDF writer (Letter size, Helvetica) for signed forms. Plain ASCII/Latin-1 text;
// anything outside it becomes "?". ponytail: no images or tables; use a real PDF library if forms
// ever need layout beyond headings and wrapped paragraphs.

export type PdfLine = { text: string; size?: number; bold?: boolean; gapBefore?: number }

const PAGE_W = 612
const PAGE_H = 792
const MARGIN = 54

const latin1 = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/[^\x20-\x7e\xa0-\xff]/g, "?")
const escape = (s: string) => latin1(s).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)")

/** Wraps at roughly the Helvetica average glyph width; good enough for forms. */
function wrap(text: string, size: number) {
  const maxChars = Math.floor((PAGE_W - 2 * MARGIN) / (size * 0.5))
  const out: string[] = []
  for (const para of text.split("\n")) {
    let line = ""
    for (const word of para.split(/\s+/)) {
      if ((line + " " + word).trim().length > maxChars && line) {
        out.push(line)
        line = word
      } else line = (line + " " + word).trim()
    }
    out.push(line)
  }
  return out
}

export function renderPdf(lines: PdfLine[]): Uint8Array {
  // Lay out into pages of content-stream operations.
  const pages: string[][] = [[]]
  let y = PAGE_H - MARGIN
  for (const l of lines) {
    const size = l.size ?? 11
    y -= l.gapBefore ?? 0
    for (const part of wrap(l.text, size)) {
      if (y - size * 1.4 < MARGIN) {
        pages.push([])
        y = PAGE_H - MARGIN
      }
      y -= size * 1.4
      pages[pages.length - 1].push(`BT /${l.bold ? "F2" : "F1"} ${size} Tf ${MARGIN} ${y.toFixed(1)} Td (${escape(part)}) Tj ET`)
    }
  }

  // Objects: 1 catalog, 2 pages, 3 Helvetica, 4 Helvetica-Bold, then (page, content) pairs.
  const objects: string[] = []
  const kids = pages.map((_, i) => `${5 + i * 2} 0 R`).join(" ")
  objects.push("<< /Type /Catalog /Pages 2 0 R >>")
  objects.push(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`)
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>")
  pages.forEach((ops, i) => {
    const stream = ops.join("\n")
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`)
    objects.push(`<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream`)
  })

  let out = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n"
  const offsets: number[] = []
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(out, "latin1"))
    out += `${i + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref = Buffer.byteLength(out, "latin1")
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return new Uint8Array(Buffer.from(out, "latin1"))
}
