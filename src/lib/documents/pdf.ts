import path from 'node:path'
import { formatDate } from '@/lib/format'
import type { DetailSection } from './describe'
import { SITE_NAME } from './policy'

const INK = '#071a5e'
const MUTED = '#4a5678'
const RULE = '#c3cfea'
const MARGIN = 50
const LABEL_WIDTH = 165

/** Mukta by Ek Type: Latin, Hindi and the rupee sign in one file (assets/fonts, SIL Open Font License). */
const font = (name: string) => path.join(process.cwd(), 'assets', 'fonts', `Mukta-${name}.ttf`)

export type DetailsPdf = { ref: string; sentAt: Date | null; sections: DetailSection[]; files: { name: string; kind: string; password: string | null }[] }

/** The details as a printable A4 page for the bank's file. Made on request and never stored. */
export async function detailsPdf({ ref, sentAt, sections, files }: DetailsPdf): Promise<Buffer> {
  // Loaded only when a page is made, so no other page of the site depends on it.
  const { default: PDFDocument } = await import('pdfkit')
  const doc = new PDFDocument({
    size: 'A4', margin: MARGIN, bufferPages: true, font: font('Regular'),
    info: { Title: `Loan application ${ref}`, Author: SITE_NAME, Creator: SITE_NAME, Producer: SITE_NAME },
  })
  const done = new Promise<Buffer>((resolve, reject) => {
    const parts: Buffer[] = []
    doc.on('data', (part: Buffer) => parts.push(part))
    doc.on('end', () => resolve(Buffer.concat(parts)))
    doc.on('error', reject)
  })
  doc.registerFont('regular', font('Regular')).registerFont('bold', font('Bold'))
  const width = doc.page.width - 2 * MARGIN
  const bottom = () => doc.page.height - MARGIN - 24

  doc.font('bold').fontSize(20).fillColor(INK).text('Loan application details', MARGIN, MARGIN)
  doc.font('regular').fontSize(10.5).fillColor(MUTED)
    .text(`Reference ${ref}${sentAt ? `. Sent by the customer on ${formatDate(sentAt)}` : ''}. Collected by ${SITE_NAME}, loan facilitator (DSA).`, { width })
  doc.moveDown(0.6)

  const row = (label: string, value: string) => {
    doc.font('regular').fontSize(11)
    const valueWidth = width - LABEL_WIDTH
    const height = Math.max(doc.heightOfString(value, { width: valueWidth }), doc.heightOfString(label, { width: LABEL_WIDTH - 12 })) + 9
    if (doc.y + height > bottom()) doc.addPage()
    const y = doc.y
    doc.moveTo(MARGIN, y).lineTo(MARGIN + width, y).lineWidth(0.6).strokeColor(RULE).stroke()
    doc.fillColor(MUTED).text(label, MARGIN, y + 4, { width: LABEL_WIDTH - 12 })
    doc.fillColor('#101b3b').text(value, MARGIN + LABEL_WIDTH, y + 4, { width: valueWidth })
    doc.x = MARGIN
    doc.y = y + height
  }
  const heading = (title: string) => {
    if (doc.y + 70 > bottom()) doc.addPage()
    doc.moveDown(0.5)
    doc.font('bold').fontSize(13).fillColor(INK).text(title, MARGIN, doc.y, { width })
    doc.moveDown(0.15)
  }
  for (const section of sections) {
    heading(section.title)
    for (const [label, value] of section.rows) row(label, value)
  }
  if (files.length) {
    heading('Documents')
    for (const f of files) row(f.name, f.password ? `${f.kind}. Opens with this password: ${f.password}` : f.kind)
  }

  const { count } = doc.bufferedPageRange()
  for (let i = 0; i < count; i++) {
    doc.switchToPage(i)
    doc.page.margins.bottom = 0 // or writing this low would start a new page
    doc.font('regular').fontSize(9).fillColor(MUTED)
      .text(`Confidential. For the loan application of this customer only. Page ${i + 1} of ${count}`, MARGIN, doc.page.height - MARGIN - 6, { width, lineBreak: false })
  }
  doc.end()
  return done
}
