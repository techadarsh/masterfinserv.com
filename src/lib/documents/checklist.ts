import { safeName } from './names'

/** One kind of paper on the checklist, as it is copied onto a request. Later changes in the settings do not touch it. */
export type PaperType = {
  key: string
  label: string
  /** Name of the file for the bank, for example "PAN". */
  fileName: string
  help: string
  helpUrl: string | null
  required: boolean
  min: number
  max: number
}
export type WorkType = 'salaried' | 'business'
export const WORK_LABEL: Record<WorkType, string> = { salaried: 'Salaried', business: 'Business owner, doctor or self-employed' }

/** The words of the enquiry form are the owner's, so this only makes a first guess that staff can change. */
export const guessWork = (employmentType?: string | null): WorkType =>
  /business|self|doctor|professional|owner|shop|trader/i.test(employmentType ?? '') ? 'business' : 'salaried'

type Row = Omit<PaperType, 'key' | 'helpUrl'> & { helpUrl?: string }

const PAN: Row = { label: 'PAN card', fileName: 'PAN', help: 'A clear photo of the front side. All four corners and all letters must be easy to read.', required: true, min: 1, max: 2 }
const AADHAAR: Row = {
  label: 'Masked Aadhaar', fileName: 'Aadhaar', required: true, min: 1, max: 2,
  help: 'Please send a masked Aadhaar: the first 8 digits are hidden, for example XXXX XXXX 1234. You can download it free from UIDAI: choose "Masked Aadhaar" there.',
  helpUrl: 'https://myaadhaar.uidai.gov.in/genricDownloadAadhaar',
}
const BANK: Row = {
  label: 'Bank statement, last 6 months', fileName: 'Bank-statement', required: true, min: 1, max: 6,
  help: 'The account where your salary or business money comes in. The PDF from your bank app or email is best. If it opens with a password, you can write the password after you add the file.',
}
const ADDRESS: Row = {
  label: 'Proof of your present address', fileName: 'Address-proof', required: true, min: 1, max: 3,
  help: 'One of these: electricity bill, gas bill, rent agreement, passport or voter ID. It must show the address where you live now.',
}

export const DEFAULT_SALARIED: Row[] = [
  PAN,
  AADHAAR,
  { label: 'Salary slips, last 3 months', fileName: 'Salary-slip', required: true, min: 1, max: 6, help: 'One slip for each month. They can be separate files or one PDF with all three.' },
  BANK,
  ADDRESS,
]
export const DEFAULT_BUSINESS: Row[] = [
  PAN,
  AADHAAR,
  { label: 'Income tax returns, last 2 years', fileName: 'ITR', required: true, min: 1, max: 6, help: 'The ITR form or acknowledgement of both years. Add the computation of income if you have it.' },
  { label: 'GST or registration proof', fileName: 'GST-or-registration', required: true, min: 1, max: 4, help: 'GST certificate, Udyam certificate, shop licence, or medical registration for doctors.' },
  BANK,
  ADDRESS,
]

export const MAX_FILES = 40
export const MAX_TOTAL_BYTES = 150 * 1024 * 1024

export type ChecklistRow = { label?: string | null; fileName?: string | null; help?: string | null; helpUrl?: string | null; required?: boolean | null; min?: number | null; max?: number | null }

export const toPapers = (rows: ChecklistRow[]): PaperType[] =>
  rows.map((r) => {
    const fileName = safeName(r.fileName || r.label || 'File')
    const max = Math.min(Math.max(r.max ?? 1, 1), 12)
    return {
      key: fileName.toLowerCase(),
      label: r.label || fileName,
      fileName,
      help: r.help ?? '',
      helpUrl: r.helpUrl && /^https:\/\//.test(r.helpUrl) ? r.helpUrl : null,
      required: r.required !== false,
      min: Math.min(Math.max(r.min ?? 1, 1), max),
      max,
    }
  })
