'use client'
import { Link } from '@payloadcms/ui'
import { ageLabel, dueLabel, dueState } from '@/lib/crm/dates'
import { leadHref, type LeadCard } from '@/lib/crm/desk'
import { formatLakhCrore } from '@/lib/format'
import { OPEN_STAGES } from '@/lib/leads/stages'
import { telUrl } from '@/lib/phone'
import { MoveIcon, PhoneIcon } from '../icons'

export function DueBadge({ lead, now }: { lead: Pick<LeadCard, 'followUpAt' | 'stage'>; now: Date }) {
  const state = dueState(lead.followUpAt, now)
  if (!state || !OPEN_STAGES.includes(lead.stage)) return null
  return <span className="mf-due" data-state={state}>{dueLabel(lead.followUpAt!, now)}</span>
}

export function Card({ lead, loan, now, onMove }: { lead: LeadCard; loan?: string; now: Date; onMove?: () => void }) {
  return (
    <>
      <div className="mf-card__main">
        <Link href={leadHref(lead.id)} prefetch={false} draggable={false} className="mf-card__name">{lead.name}</Link>
        {lead.priority === 'high' && <span className="mf-flag">High</span>}
      </div>
      <p className="mf-card__loan">
        <span>{loan ?? 'Loan type not chosen'}</span>
        {lead.amount ? <strong>{formatLakhCrore(lead.amount)}</strong> : null}
      </p>
      <p className="mf-card__meta">
        <span>{lead.city || 'No city'}</span>
        <span title="Time since the enquiry">{ageLabel(lead.createdAt, now)} old</span>
      </p>
      <p className="mf-card__meta">
        <DueBadge lead={lead} now={now} />
        <span className="mf-card__who">{lead.assignedToName ?? 'Nobody yet'}</span>
      </p>
      <div className="mf-card__actions">
        <a className="mf-card__act" href={telUrl(lead.phone)} draggable={false} aria-label={`Call ${lead.name}`}>
          <PhoneIcon /> Call
        </a>
        <button type="button" className="mf-card__act" onClick={onMove} aria-label={`Move ${lead.name} to another stage`} aria-haspopup="dialog">
          <MoveIcon /> Move to
        </button>
      </div>
    </>
  )
}
