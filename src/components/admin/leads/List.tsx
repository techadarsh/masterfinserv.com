'use client'
import { Link } from '@payloadcms/ui'
import { ageLabel } from '@/lib/crm/dates'
import { leadHref, LIST_SIZE, type DeskPage, type LeadCard, type LoanOption } from '@/lib/crm/desk'
import { formatLakhCrore } from '@/lib/format'
import { STAGES } from '@/lib/leads/stages'
import { telUrl } from '@/lib/phone'
import { PhoneIcon } from '../icons'
import { DueBadge } from './Card'

type Props = {
  data: DeskPage
  loans: LoanOption[]
  now: string
  page: number
  onMove: (card: LeadCard) => void
  onPage: (page: number) => void
}

export function List({ data, loans, now, page, onMove, onPage }: Props) {
  const names = new Map(loans.map((l) => [l.id, l.name]))
  const at = new Date(now)
  const pages = Math.max(1, Math.ceil(data.total / LIST_SIZE))
  return (
    <>
      <table className="mf-list">
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Loan</th>
            <th scope="col">Stage</th>
            <th scope="col">Follow-up</th>
            <th scope="col">Given to</th>
            <th scope="col"><span className="mf-sr">Call</span></th>
          </tr>
        </thead>
        <tbody>
          {data.cards.map((lead) => (
            <tr key={lead.id} data-lead={lead.id}>
              <td className="mf-list__name">
                <Link href={leadHref(lead.id)} prefetch={false}>{lead.name}</Link>
                {lead.priority === 'high' && <span className="mf-flag">High</span>}
                <small>{lead.city ? `${lead.city}, ` : ''}{ageLabel(lead.createdAt, at)} old</small>
              </td>
              <td className="mf-list__loan">
                {lead.loan ? (names.get(lead.loan) ?? '') : 'Not chosen'}
                {lead.amount ? <small>{formatLakhCrore(lead.amount)}</small> : null}
              </td>
              <td className="mf-list__stage">
                <button type="button" className="mf-btn" aria-haspopup="dialog" onClick={() => onMove(lead)} aria-label={`Stage of ${lead.name}: ${stageLabel(lead)}. Change`}>
                  {stageLabel(lead)}
                </button>
              </td>
              <td className="mf-list__due"><DueBadge lead={lead} now={at} /></td>
              <td className="mf-list__who">{lead.assignedToName}</td>
              <td className="mf-list__call">
                <a className="mf-icon-btn" href={telUrl(lead.phone)} aria-label={`Call ${lead.name}`}><PhoneIcon /></a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {pages > 1 && (
        <nav className="mf-pages" aria-label="Pages">
          <button type="button" className="mf-btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>Newer</button>
          <span>Page {page} of {pages}</span>
          <button type="button" className="mf-btn" disabled={page >= pages} onClick={() => onPage(page + 1)}>Older</button>
        </nav>
      )}
    </>
  )
}

const stageLabel = (lead: LeadCard) => STAGES.find((s) => s.value === lead.stage)!.label
