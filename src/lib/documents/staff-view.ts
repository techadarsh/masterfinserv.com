import type { DetailSection } from './describe'
import type { PaperType, WorkType } from './checklist'
import type { CustomerState, LinkState } from './links'
import type { TimelineEntry } from './log'

/** What the documents box in the panel gets. Types only, so nothing of the server ends up in the browser. */
export type StaffFile = { id: number; name: string; label: string; size: string; password: string | null }
export type StaffDetails = { sections: DetailSection[]; files: StaffFile[] }
export type StaffLink = { ref: string; lender: string; state: LinkState; expiresAt: string; downloads: number; maxDownloads: number | null }
export type DocumentsOverview = {
  inside: boolean
  isAdmin: boolean
  canAsk: boolean
  guess: WorkType
  papers: Record<WorkType, PaperType[]>
  defaults: { customerDays: number; lenderDays: number; maxDownloads: number | null }
  request: null | {
    ref: string
    state: CustomerState
    again: boolean
    work: WorkType
    askedAt: string
    expiresAt: string
    submittedAt: string | null
    steps: { key: string; title: string; done: boolean; files: number | null }[]
    papers: PaperType[]
  }
  links: StaffLink[]
  history: TimelineEntry[]
}
