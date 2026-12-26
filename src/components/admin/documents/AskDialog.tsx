'use client'
import { useState } from 'react'
import { WORK_LABEL, type PaperType, type WorkType } from '@/lib/documents/checklist'
import { DETAIL_GROUPS } from '@/lib/documents/form'
import type { DocumentsOverview } from '@/lib/documents/staff-view'
import { Dialog, Star, StarNote } from '../Dialog'

export type Ask = { work: WorkType; papers: string[]; details: string[]; extra: string; note: string }

/** The checklist, ready for this kind of work. After the first round it asks only for what is missing. */
export function AskDialog({ data, busy, onClose, onAsk }: { data: DocumentsOverview; busy: boolean; onClose: () => void; onAsk: (ask: Ask) => void }) {
  const r = data.request
  const again = !!r?.submittedAt
  const [work, setWork] = useState<WorkType>(r?.work ?? data.guess)
  const asked = r?.steps.filter((s) => s.key.startsWith('file:')).map((s) => s.key.slice(5)) ?? []
  const first = (w: WorkType) => data.papers[w].filter((p) => p.required).map((p) => p.key)
  const [papers, setPapers] = useState<string[]>(again ? [] : r ? asked : first(work))
  const [details, setDetails] = useState<string[]>([])
  const [extra, setExtra] = useState('')
  const [note, setNote] = useState('')

  const other: WorkType = work === 'business' ? 'salaried' : 'business'
  const list = [...new Map<string, PaperType>([...data.papers[work], ...data.papers[other], ...(r?.papers ?? [])].map((p) => [p.key, p])).values()]
  const toggle = (all: string[], key: string) => (all.includes(key) ? all.filter((k) => k !== key) : [...all, key])
  const nothing = !papers.length && !extra.trim() && !(again && details.length)
  return (
    <Dialog title={again ? 'Ask for missing papers' : r ? 'Change the list' : 'Ask for documents'} onClose={onClose}>
      <StarNote />
      {!again && (
        <fieldset className="mf-radios">
          <legend className="mf-lead__label">Type of work<Star /></legend>
          {(Object.keys(WORK_LABEL) as WorkType[]).map((w) => (
            <label key={w}>
              <input
                type="radio" name="mf-work" checked={work === w}
                onChange={() => {
                  setWork(w)
                  setPapers(first(w))
                }}
              />
              {WORK_LABEL[w]}
            </label>
          ))}
        </fieldset>
      )}
      <fieldset className="mf-radios">
        <legend className="mf-lead__label">{again ? 'What should the customer send again?' : 'Documents'}<Star /><small>Tick at least one, or write another one below.</small></legend>
        {list.map((p) => (
          <label key={p.key}>
            <input type="checkbox" checked={papers.includes(p.key)} onChange={() => setPapers(toggle(papers, p.key))} />
            {p.label}
          </label>
        ))}
        {again && DETAIL_GROUPS.map((g) => (
          <label key={g.key}>
            <input type="checkbox" checked={details.includes(g.key)} onChange={() => setDetails(toggle(details, g.key))} />
            Details: {g.title}
          </label>
        ))}
      </fieldset>
      <label className="mf-field">
        Another document (optional)
        <input value={extra} maxLength={80} placeholder="For example Rent agreement" onChange={(e) => setExtra(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
      </label>
      <label className="mf-field">
        Message to the customer (optional)
        <textarea rows={3} value={note} maxLength={500} placeholder={again ? 'For example: The bank statement for June is missing.' : ''} onChange={(e) => setNote(e.target.value)} />
        <small>It is shown at the top of the customer&apos;s page.</small>
      </label>
      <button type="button" className="mf-btn mf-btn--primary" disabled={busy || nothing} onClick={() => onAsk({ work, papers, details, extra: extra.trim(), note: note.trim() })}>
        {r ? 'Save and get the link' : 'Make the link'}
      </button>
    </Dialog>
  )
}
