'use client'
import { toast, useDocumentInfo, useForm, useFormModified } from '@payloadcms/ui'
import { useState } from 'react'
import { dateTimeLabel, fromIst, istDateKey, istDayStart } from '@/lib/crm/dates'
import type { LoanOption } from '@/lib/crm/desk'
import type { TeamMember } from '@/lib/crm/team'
import { formatDate, formatLakhCrore } from '@/lib/format'
import { fillTemplate } from '@/lib/leads/message'
import { STAGES, type Stage } from '@/lib/leads/stages'
import { telUrl, whatsappUrl } from '@/lib/phone'
import type { Lead } from '@/payload-types'
import { api, messageOf } from '../api'
import { Dialog } from '../Dialog'
import { DocumentsBox } from '../documents/DocumentsBox'
import { PhoneIcon, WhatsAppIcon } from '../icons'
import { DueBadge } from './Card'
import { MoveDialog, type MoveExtra } from './MoveDialog'

type Template = { name: string; message: string }
type Props = { team: TeamMember[]; loans: LoanOption[]; templates: Template[]; userId: number; isAdmin: boolean }

const idOf = (value: unknown): number | null =>
  value && typeof value === 'object' ? (value as { id: number }).id : ((value as number | null | undefined) ?? null)

/** 98765 43210 */
const readable = (phone: string) => (/^\d{10}$/.test(phone) ? `${phone.slice(0, 5)} ${phone.slice(5)}` : phone)

export function LeadPanel({ team, loans, templates, userId, isAdmin }: Props) {
  const { data, id, setData } = useDocumentInfo()
  const { dispatchFields, submit } = useForm()
  const modified = useFormModified()
  const [busy, setBusy] = useState(false)
  const [dialog, setDialog] = useState<'whatsapp' | { to: Stage } | null>(null)
  if (!data || !id) return null
  const lead = data as Lead
  const loan = loans.find((l) => l.id === idOf(lead.loanProduct))?.name

  /**
   * Saves one change right away. Edits still open in the form below are saved first: otherwise Payload can take our
   * own change for someone else's and ask to reload the page, which would lose them.
   */
  const run = async (request: () => Promise<{ doc: Lead }>, done: string): Promise<boolean> => {
    setBusy(true)
    try {
      // Payload shows its own message at the field when the form cannot be saved.
      if (modified && !(await submit({ disableSuccessStatus: true }))?.res.ok) return false
      const { doc } = await request()
      for (const path of ['stage', 'closedReason', 'followUpAt', 'assignedTo', 'assignedToName', 'disbursedAmount', 'disbursedOn'] as const) {
        const value = path === 'assignedTo' ? idOf(doc.assignedTo) : (doc[path] ?? null)
        if (value !== (path === 'assignedTo' ? idOf(lead.assignedTo) : (lead[path] ?? null)))
          dispatchFields({ type: 'UPDATE', path, value, initialValue: value, valid: true })
      }
      setData(doc)
      toast.success(done)
      return true
    } catch (error) {
      toast.error(messageOf(error))
      return false
    } finally {
      setBusy(false)
    }
  }
  const save = (body: Partial<Record<keyof Lead, unknown>>, done: string) =>
    run(() => api(`/leads/${id}?depth=0`, { method: 'PATCH', body }), done)
  const note = (body: { text: string } | { remove: string }, done: string) =>
    run(() => api(`/leads/${id}/note`, { method: 'POST', body }), done)

  const move = (to: Stage, extra: MoveExtra = {}) => {
    setDialog(null)
    void save({ stage: to, ...extra }, `Stage: ${STAGES.find((s) => s.value === to)!.label}`)
  }

  return (
    <section className="mf-lead" aria-label="Work on this lead" aria-busy={busy}>
      <div className="mf-lead__head">
        <div>
          <h1>{lead.name}</h1>
          <p>
            {loan ?? 'Loan type not chosen'}
            {lead.amount ? <strong> {formatLakhCrore(lead.amount)}</strong> : null}
            {lead.city ? `, ${lead.city}` : ''}
          </p>
        </div>
        <div className="mf-lead__contact">
          <a className="mf-btn mf-btn--primary mf-btn--big" href={telUrl(lead.phone)}>
            <PhoneIcon /> Call {readable(lead.phone)}
          </a>
          <button type="button" className="mf-btn mf-btn--whatsapp mf-btn--big" onClick={() => setDialog('whatsapp')} aria-haspopup="dialog">
            <WhatsAppIcon /> WhatsApp
          </button>
        </div>
      </div>

      <div className="mf-stages" role="group" aria-label="Stage">
        {STAGES.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={lead.stage === value}
            disabled={busy}
            onClick={() => {
              if (value === lead.stage) return
              if (value === 'closed' || value === 'disbursed') setDialog({ to: value })
              else move(value)
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {lead.stage === 'closed' && lead.closedReason && <p className="mf-lead__result">Closed: {lead.closedReason}</p>}
      {lead.stage === 'disbursed' && lead.disbursedAmount ? (
        <p className="mf-lead__result">Paid out {formatLakhCrore(lead.disbursedAmount)} on {formatDate(lead.disbursedOn)}</p>
      ) : null}

      <div className="mf-lead__row">
        <FollowUp lead={lead} busy={busy} onSet={(followUpAt, label) => void save({ followUpAt }, label)} />
        <label className="mf-lead__assign">
          <span className="mf-lead__label">Given to</span>
          <select
            value={idOf(lead.assignedTo) ?? ''}
            disabled={busy}
            onChange={(e) => {
              const person = team.find((m) => m.id === Number(e.target.value))
              void save({ assignedTo: person?.id ?? null }, person ? `Given to ${person.name}` : 'Not given to anyone')
            }}
          >
            <option value="">Nobody yet</option>
            {team.map((m) => <option key={m.id} value={m.id}>{m.id === userId ? `${m.name} (you)` : m.name}</option>)}
            {idOf(lead.assignedTo) !== null && !team.some((m) => m.id === idOf(lead.assignedTo)) && (
              <option value={idOf(lead.assignedTo)!} disabled>{lead.assignedToName ?? 'Former team member'}</option>
            )}
          </select>
        </label>
      </div>

      <DocumentsBox leadId={Number(id)} stage={lead.stage} holder={idOf(lead.assignedTo)} />

      <NoteForm busy={busy} onAdd={(text) => note({ text }, 'Note saved')} />
      <Timeline
        lead={lead}
        onRemove={isAdmin ? (noteId) => window.confirm('Remove this note for good?') && void note({ remove: noteId }, 'Note removed') : undefined}
      />

      {dialog === 'whatsapp' && (
        <Dialog title={`WhatsApp to ${lead.name}`} onClose={() => setDialog(null)}>
          <ul className="mf-templates">
            {[...templates, { name: 'Empty message', message: '' }].map((t, i) => {
              const text = fillTemplate(t.message, { name: lead.name, loan: loan?.toLowerCase() ?? 'loan', amount: lead.amount ? formatLakhCrore(lead.amount) : '' })
              return (
                <li key={i}>
                  <a href={whatsappUrl(lead.phone, text)} target="_blank" rel="noopener noreferrer" onClick={() => setDialog(null)}>
                    <strong>{t.name}</strong>
                    {text && <span>{text}</span>}
                  </a>
                </li>
              )
            })}
          </ul>
        </Dialog>
      )}
      {dialog && dialog !== 'whatsapp' && (
        <MoveDialog name={lead.name} current={lead.stage} to={dialog.to} amount={lead.disbursedAmount ?? lead.amount} onClose={() => setDialog(null)} onMove={move} />
      )}
    </section>
  )
}

function FollowUp({ lead, busy, onSet }: { lead: Lead; busy: boolean; onSet: (at: string | null, message: string) => void }) {
  const [picking, setPicking] = useState(false)
  const now = new Date()
  const today = istDateKey(now)
  const [day, setDay] = useState(today)
  const [time, setTime] = useState('10:00')
  const quick = (days: number, label: string) => onSet(fromIst(istDateKey(istDayStart(now, days))), `Follow-up: ${label}`)
  return (
    <div className="mf-lead__follow" role="group" aria-label="Follow-up">
      <span className="mf-lead__label">
        Follow-up <DueBadge lead={lead} now={now} />
        {!lead.followUpAt && <em>not set</em>}
      </span>
      <div className="mf-lead__chips">
        <button type="button" className="mf-chip" disabled={busy} onClick={() => quick(0, 'today')}>Today</button>
        <button type="button" className="mf-chip" disabled={busy} onClick={() => quick(1, 'tomorrow')}>Tomorrow</button>
        <button type="button" className="mf-chip" disabled={busy} onClick={() => quick(3, 'in 3 days')}>In 3 days</button>
        <button type="button" className="mf-chip" aria-expanded={picking} onClick={() => setPicking(!picking)}>Pick a date</button>
        {lead.followUpAt && <button type="button" className="mf-link" disabled={busy} onClick={() => onSet(null, 'Follow-up cleared')}>Clear</button>}
      </div>
      {/* Not a <form>: this panel sits inside Payload's own form. */}
      {picking && (
        <div className="mf-lead__pick">
          <input type="date" aria-label="Follow-up date" value={day} min={today} onChange={(e) => setDay(e.target.value)} />
          <input type="time" aria-label="Follow-up time" value={time} onChange={(e) => setTime(e.target.value)} />
          <button
            type="button"
            className="mf-btn mf-btn--primary"
            disabled={busy || !fromIst(day, time) || day < today}
            onClick={() => {
              const at = fromIst(day, time)
              if (at) onSet(at, `Follow-up: ${formatDate(at)}`)
              setPicking(false)
            }}
          >
            Set
          </button>
        </div>
      )}
    </div>
  )
}

function NoteForm({ busy, onAdd }: { busy: boolean; onAdd: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState('')
  const add = async () => {
    if (text.trim() && (await onAdd(text))) setText('')
  }
  return (
    <div className="mf-note">
      <label htmlFor="mf-note" className="mf-lead__label">Quick note</label>
      <div>
        <textarea
          id="mf-note"
          rows={2}
          maxLength={2000}
          value={text}
          placeholder="What did they say?"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void add()
          }}
        />
        <button type="button" className="mf-btn mf-btn--primary" disabled={busy || !text.trim()} onClick={() => void add()}>Add note</button>
      </div>
    </div>
  )
}

const SHOWN = 6

function Timeline({ lead, onRemove }: { lead: Lead; onRemove?: (noteId: string) => void }) {
  const [all, setAll] = useState(false)
  const entries = [
    ...(lead.notes ?? []).map((n) => ({ key: `n${n.id}`, note: n.id ?? null, text: n.text, by: n.author, at: n.at ?? lead.createdAt })),
    ...(lead.activity ?? []).map((a) => ({ key: `a${a.id}`, note: null, text: a.text, by: a.by, at: a.at ?? lead.createdAt })),
  ].sort((a, b) => b.at.localeCompare(a.at))
  if (!entries.length) return null
  return (
    <div className="mf-timeline">
      <h2 className="mf-lead__label">Notes and history</h2>
      <ol>
        {(all ? entries : entries.slice(0, SHOWN)).map((e) => (
          <li key={e.key} data-note={e.note ? true : undefined}>
            <p>{e.text}</p>
            <small>
              {e.by ? `${e.by}, ` : ''}<time dateTime={e.at}>{dateTimeLabel(e.at)}</time>
              {e.note && onRemove && <button type="button" className="mf-link" onClick={() => onRemove(e.note!)}>Remove</button>}
            </small>
          </li>
        ))}
      </ol>
      {entries.length > SHOWN && (
        <button type="button" className="mf-link" onClick={() => setAll(!all)}>{all ? 'Show less' : `Show all ${entries.length}`}</button>
      )}
    </div>
  )
}
