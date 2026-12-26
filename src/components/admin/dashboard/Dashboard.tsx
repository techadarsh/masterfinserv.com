import { Link } from '@payloadcms/ui'
import type { AdminViewServerProps } from 'payload'
import { has } from '@/access/roles'
import { ageLabel } from '@/lib/crm/dates'
import { contentSummary, leadSummary, type ContentSummary, type LeadSummary } from '@/lib/crm/dashboard'
import { leadHref } from '@/lib/crm/desk'
import { formatDate, formatLakhCrore } from '@/lib/format'
import { OPEN_STAGES, type Stage } from '@/lib/leads/stages'
import { telUrl } from '@/lib/phone'
import { CheckIcon, PhoneIcon } from '../icons'
import { DueBadge } from '../leads/Card'
import { Bars, Days } from './Charts'

const LEADS = '/admin/collections/leads'

export async function Dashboard({ payload, user }: Pick<AdminViewServerProps, 'payload' | 'user'>) {
  if (!user || !has(user, 'admin', 'editor', 'staff')) return null
  const now = new Date()
  const asker = { payload, user }
  const [leads, content] = await Promise.all([
    has(user, 'admin', 'staff') ? leadSummary(asker, now) : null,
    has(user, 'admin', 'editor') ? contentSummary(asker, has(user, 'admin'), now) : null,
  ])
  const today = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).format(now)
  return (
    <div className="mf-home">
      <header className="mf-home__head">
        <h1>{today}</h1>
        <div>
          {leads && <Link className="mf-btn mf-btn--primary" href={`${LEADS}/create`} prefetch={false}>Add lead</Link>}
          {content && <Link className="mf-btn" href="/admin/collections/offers/create" prefetch={false}>New offer</Link>}
          <a className="mf-btn" href="/" target="_blank" rel="noopener noreferrer">Open website</a>
        </div>
      </header>
      {leads && <Leads data={leads} now={now} />}
      {content && <Content data={content} now={now} />}
    </div>
  )
}

function Leads({ data, now }: { data: LeadSummary; now: Date }) {
  const due = data.overdue + data.dueToday
  const open = data.stages.filter((s) => OPEN_STAGES.includes(s.key))
  const total = (stage: Stage) => data.stages.find((s) => s.key === stage)!.count.toLocaleString('en-IN')
  return (
    <>
      <ul className="mf-figures">
        <Figure label="New today" value={data.newToday} href={`${LEADS}?view=list`} />
        <Figure label="Follow-ups overdue" value={data.overdue} href={`${LEADS}?due=1`} alert={data.overdue > 0} />
        <Figure label="Follow-ups today" value={data.dueToday} href={`${LEADS}?due=1`} />
        <Figure label="Open, not given to anyone" value={data.unassigned} href={LEADS} />
      </ul>

      <section className="mf-panel">
        <header>
          <h2>Call these people</h2>
          {due > data.followUps.length && <Link className="mf-link" href={`${LEADS}?due=1&view=list`} prefetch={false}>See all {due}</Link>}
        </header>
        {data.followUps.length ? (
          <ul className="mf-calls">
            {data.followUps.map((lead) => (
              <li key={lead.id}>
                <div>
                  <Link href={leadHref(lead.id)} prefetch={false}>{lead.name}</Link>
                  <small>
                    {[lead.amount && formatLakhCrore(lead.amount), lead.city, lead.assignedToName && `with ${lead.assignedToName}`].filter(Boolean).join(', ')}
                  </small>
                </div>
                <DueBadge lead={lead} now={now} />
                <a className="mf-btn" href={telUrl(lead.phone)} aria-label={`Call ${lead.name}`}><PhoneIcon /> Call</a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mf-empty">No follow-ups are due. Set one on a lead and it shows here on the day.</p>
        )}
      </section>

      <div className="mf-charts">
        <section className="mf-panel mf-panel--wide">
          <h2>New leads, last 30 days</h2>
          <Days days={data.days} />
        </section>
        <section className="mf-panel">
          <h2>Open leads by stage</h2>
          <Bars rows={open} unit="leads" />
          <p><small>So far {total('disbursed')} disbursed and {total('closed')} closed.</small></p>
        </section>
        <section className="mf-panel">
          <h2>Loan types, last 30 days</h2>
          {data.loans.length ? <Bars rows={data.loans} unit="leads" /> : <p className="mf-empty">No leads in the last 30 days.</p>}
        </section>
      </div>
    </>
  )
}

function Figure({ label, value, href, alert }: { label: string; value: number; href: string; alert?: boolean }) {
  return (
    <li data-alert={alert || undefined}>
      <Link href={href} prefetch={false}>
        <strong>{value.toLocaleString('en-IN')}</strong>
        <span>{label}</span>
      </Link>
    </li>
  )
}

function Content({ data, now }: { data: ContentSummary; now: Date }) {
  const open = data.tasks.filter((t) => !t.done)
  return (
    <div className="mf-content">
      <div className="mf-stack">
        <section className="mf-panel">
          <h2>Offers ending in 7 days</h2>
          {data.ending.length ? (
            <ul className="mf-rows">
              {data.ending.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/collections/offers/${o.id}`} prefetch={false}>{o.title}</Link>
                  <small>ends {formatDate(o.endsAt)}</small>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mf-empty">None. <Link href="/admin/collections/offers" prefetch={false}>See all offers</Link></p>
          )}
        </section>

        <section className="mf-panel">
          <h2>Drafts not yet published</h2>
          {data.drafts.length ? (
            <ul className="mf-rows">
              {data.drafts.map((d) => (
                <li key={d.href}>
                  <Link href={d.href} prefetch={false}>{d.label}</Link>
                  <small>{d.kind}, changed {ageLabel(d.changed, now)} ago</small>
                </li>
              ))}
              {data.moreDrafts > 0 && <li><small>and {data.moreDrafts} more</small></li>}
            </ul>
          ) : (
            <p className="mf-empty">Everything is published.</p>
          )}
        </section>
      </div>

      <section className="mf-panel">
        <header>
          <h2>Finish setting up</h2>
          <small>{data.tasks.length - open.length} of {data.tasks.length} done</small>
        </header>
        <ul className="mf-tasks">
          {[...open, ...data.tasks.filter((t) => t.done)].map((t) => (
            <li key={t.label} data-done={t.done || undefined}>
              <Link href={t.href} prefetch={false}>
                <span className="mf-tasks__box">{t.done && <CheckIcon />}</span>
                <span>
                  {t.label}
                  <small>{t.done ? 'Done' : t.why}</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
