import type { Payload } from 'payload'
import { toPapers, type PaperType, type WorkType } from './checklist'
import { DEFAULT_CONSENT, KEEP_AFTER_FINISH, KEEP_AT_MOST } from './policy'

export type DocumentRules = {
  papers: Record<WorkType, PaperType[]>
  customerDays: number
  lenderDays: number
  maxDownloads: number | null
  maxBytes: number
  consentText: string
  keepAfterFinish: number
  keepAtMost: number
}

const within = (value: unknown, max: number, fallback: number): number =>
  typeof value === 'number' && value >= 1 ? Math.min(Math.trunc(value), max) : fallback

export async function documentRules(payload: Payload): Promise<DocumentRules> {
  const s = await payload.findGlobal({ slug: 'document-settings', depth: 0, overrideAccess: true })
  return {
    papers: { salaried: toPapers(s.salaried ?? []), business: toPapers(s.business ?? []) },
    customerDays: within(s.customerDays, 30, 7),
    lenderDays: within(s.lenderDays, 30, 7),
    maxDownloads: s.maxDownloads ? within(s.maxDownloads, 500, 500) : null,
    maxBytes: within(s.maxFileMb, 10, 10) * 1024 * 1024,
    consentText: s.consentText || DEFAULT_CONSENT,
    keepAfterFinish: within(s.keepAfterFinish, KEEP_AFTER_FINISH, KEEP_AFTER_FINISH),
    keepAtMost: within(s.keepAtMost, KEEP_AT_MOST, KEEP_AT_MOST),
  }
}
