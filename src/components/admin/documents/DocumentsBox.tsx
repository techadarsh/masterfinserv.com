'use client'
import { toast } from '@payloadcms/ui'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { dateTimeLabel } from '@/lib/crm/dates'
import { formatDate } from '@/lib/format'
import { internationalDigits } from '@/lib/phone'
import type { DocumentsOverview, StaffDetails, StaffLink } from '@/lib/documents/staff-view'
import { Dialog, Star, StarNote } from '../Dialog'
import { CheckIcon, WhatsAppIcon } from '../icons'
import { AskDialog, type Ask } from './AskDialog'
import { CodeDialog } from './CodeDialog'
import { send, type Reply } from './request'
import { ShareCard } from './ShareCard'

type Shown =
  | { is: 'ask' }
  | { is: 'customer'; url: string; message: string; phone: string }
  | { is: 'lender'; lender: string; url: string; linkMessage: string; code: string; codeMessage: string }
  | { is: 'new-link' }
  | { is: 'link'; link: StaffLink }
  | { is: 'app' }
  | { is: 'code'; then: () => void }

const STATE = {
  waiting: ['Waiting for the customer', 'scheduled'], sent: ['Everything is here', 'live'], off: ['Link switched off', 'expired'],
  locked: ['Link locked', 'expired'], expired: ['Link has ended', 'expired'],
} as const
const LINK_STATE = { on: ['Works', 'live'], off: ['Switched off', ''], locked: ['Locked', 'expired'], expired: ['Ended', ''] } as const

/** Documents of one lead: ask, watch, read, and hand over to banks. `stage` is only there to look again after a move. */
export function DocumentsBox({ leadId, stage, holder }: { leadId: number; stage: string; holder: number | null }) {
  const [data, setData] = useState<DocumentsOverview | null>(null)
  const [closed, setClosed] = useState('')
  const [shown, setShown] = useState<Shown | null>(null)
  const [details, setDetails] = useState<StaffDetails | null>(null)
  const [busy, setBusy] = useState(false)
  const path = `/leads/${leadId}/documents`
  const sent = useRef(false)

  const refresh = useCallback(async () => {
    const answer = await send<DocumentsOverview>(path)
    if (!answer.ok) {
      setData(null)
      return setClosed(answer.message)
    }
    setClosed('')
    setData(answer.data)
    sent.current = answer.data.request?.state === 'sent'
  }, [path])
  useEffect(() => {
    void Promise.resolve().then(refresh)
  }, [refresh, stage, holder])
  // The customer fills the list while staff have the page open.
  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === 'visible' && !sent.current && void refresh(), 30_000)
    return () => clearInterval(timer)
  }, [refresh])

  /** Runs one button. Asks for the authenticator code when the server wants it, then does the same thing again. */
  const run = async <T,>(call: () => Promise<Reply<T>>, done: (data: T) => void | Promise<void>): Promise<void> => {
    setBusy(true)
    const answer = await call()
    setBusy(false)
    if (answer.ok) return done(answer.data)
    if (answer.stepUp) return setShown({ is: 'code', then: () => void run(call, done) })
    toast.error(answer.message)
  }
  const simple = (to: string, body: object, message: string) =>
    void run(() => send(`${path}/${to}`, body), async () => {
      toast.success(message)
      setShown(null)
      await refresh()
    })

  const shareCustomer = () =>
    run(() => send<{ url: string; message: string; phone: string }>(`${path}/customer`, { action: 'show' }), (d) => {
      setShown({ is: 'customer', ...d })
      void refresh()
    })
  const ask = (body: Ask) =>
    void run(() => send(`${path}/ask`, body), async () => {
      await refresh()
      await shareCustomer()
    })
  const shareLender = (ref: string, lender: string) =>
    run(async () => {
      const link = await send<{ url: string; message: string }>(`${path}/lender`, { action: 'show', ref })
      if (!link.ok) return link
      const code = await send<{ code: string; message: string }>(`${path}/lender`, { action: 'code', ref })
      return code.ok ? { ok: true as const, data: { url: link.data.url, linkMessage: link.data.message, code: code.data.code, codeMessage: code.data.message } } : code
    }, (d) => {
      setShown({ is: 'lender', lender, ...d })
      void refresh()
    })
  const newLink = (body: { lender: string; days: number; maxDownloads: number | null }) =>
    void run(() => send<{ ref: string }>(`${path}/lender/new`, body), async ({ ref }) => {
      await refresh()
      await shareLender(ref, body.lender)
    })
  const openDetails = () => run(() => send<StaffDetails>(`${path}/details`), (d) => {
    setShown(null)
    setDetails(d)
    void refresh()
  })
  /** Looks first whether the code is still good, so that a download is never an error page. */
  const download = (what: string) =>
    run(async () => {
      const answer = await send<{ open: boolean }>('/users/authenticator')
      return answer.ok && !answer.data.open ? { ok: false as const, status: 403, stepUp: true, message: '', body: {} } : answer
    }, () => {
      setShown(null)
      const link = document.createElement('a')
      link.href = `/api${path}/download/${what}`
      link.download = ''
      link.click()
      setTimeout(() => void refresh(), 2000)
    })
  const remove = (body: { all: true } | { file: number }, question: string) => {
    if (!window.confirm(question)) return
    void run(() => send(`${path}/delete`, body), async () => {
      toast.success('Deleted')
      setShown(null)
      if ('all' in body) setDetails(null)
      else await openDetails()
      await refresh()
    })
  }

  if (closed) return <Box><p className="mf-docs__quiet">{closed}</p></Box>
  if (!data) return <Box><p role="status" className="mf-docs__quiet">Loading</p></Box>
  const r = data.request
  const done = r?.steps.filter((s) => s.done).length ?? 0
  const state = r ? STATE[r.state] : null

  return (
    <Box status={state && <span className="mf-status" data-state={state[1]}>{state[0]}</span>} busy={busy}>
      {!r && (
        <>
          <p>The customer gets a private link, fills in their details and adds photos or PDFs on their phone.</p>
          {data.canAsk ? (
            <div><button type="button" className="mf-btn mf-btn--primary" disabled={busy} onClick={() => setShown({ is: 'ask' })}>Ask for documents</button></div>
          ) : (
            <p className="mf-docs__quiet">This lead is finished, or the person has taken their permission back.</p>
          )}
        </>
      )}

      {r && r.state !== 'sent' && (
        <>
          <p>
            <strong>{done} of {r.steps.length} done.</strong>{' '}
            {r.state === 'locked' ? 'The wrong mobile number was typed 5 times. Call the customer, check the number on this lead, then unlock the link.'
              : r.state === 'expired' ? `The link ended on ${formatDate(r.expiresAt)}. Extend it to let the customer go on. What was saved is still there.`
              : r.state === 'off' ? 'The customer cannot open the page. Ask again to make a new link.'
              : `The link works until ${formatDate(r.expiresAt)}.`}
          </p>
          <ul className="mf-docs__steps">
            {r.steps.map((s) => (
              <li key={s.key} data-done={s.done || undefined}>
                <span aria-hidden="true">{s.done && <CheckIcon />}</span>
                {s.title}
                <small>{s.done ? (s.files ? `${s.files} ${s.files === 1 ? 'file' : 'files'}` : 'done') : 'waiting'}</small>
              </li>
            ))}
          </ul>
          <div className="mf-docs__buttons">
            {r.state === 'waiting' && <button type="button" className="mf-btn mf-btn--whatsapp" disabled={busy} onClick={() => void shareCustomer()}><WhatsAppIcon /> Send the link</button>}
            {r.state === 'locked' && <button type="button" className="mf-btn mf-btn--primary" disabled={busy} onClick={() => simple('customer', { action: 'unlock' }, 'Link unlocked')}>Unlock the link</button>}
            {(r.state === 'waiting' || r.state === 'expired') && (
              <button type="button" className={`mf-btn${r.state === 'expired' ? ' mf-btn--primary' : ''}`} disabled={busy} onClick={() => simple('customer', { action: 'extend' }, `Link works ${data.defaults.customerDays} more days`)}>
                Extend by {data.defaults.customerDays} days
              </button>
            )}
            {data.canAsk && <button type="button" className={`mf-btn${r.state === 'off' ? ' mf-btn--primary' : ''}`} disabled={busy} onClick={() => setShown({ is: 'ask' })}>{r.state === 'off' ? 'Ask again' : 'Change the list'}</button>}
            {r.state !== 'off' && (
              <button type="button" className="mf-btn" disabled={busy} onClick={() => window.confirm('The customer can no longer use this link. What they have saved stays. Go on?') && simple('customer', { action: 'off' }, 'Link switched off')}>
                Switch off
              </button>
            )}
          </div>
        </>
      )}

      {r?.submittedAt && (
        <>
          <p>The customer sent the documents on {dateTimeLabel(r.submittedAt)}.</p>
          <div className="mf-docs__buttons">
            {!details && <button type="button" className="mf-btn mf-btn--primary" disabled={busy} onClick={() => void openDetails()}>See details and files</button>}
            <button type="button" className="mf-btn" disabled={busy} onClick={() => void download('all.zip')}>Download everything (ZIP)</button>
            {r.state === 'sent' && data.canAsk && <button type="button" className="mf-btn" disabled={busy} onClick={() => setShown({ is: 'ask' })}>Ask for missing papers</button>}
          </div>
          {details && (
            <Details
              data={details} isAdmin={data.isAdmin} busy={busy} onHide={() => setDetails(null)} onDownload={(what) => void download(what)}
              onRemove={(id, name) => remove({ file: id }, `Delete ${name} for good? The banks can no longer download it either.`)}
            />
          )}

          <h3>Links for banks</h3>
          <p className="mf-docs__quiet">Make one link for each bank. Then you can see who opened it and switch off only that one.</p>
          <ul className="mf-docs__links">
            {data.links.map((l) => {
              const [label, look] = LINK_STATE[l.state]
              return (
                <li key={l.ref} data-off={l.state === 'off' || undefined}>
                  <div>
                    <strong>{l.lender}</strong> <span className="mf-status" data-state={look}>{label}</span>
                    <small>
                      {l.ref}, until {formatDate(l.expiresAt)}, {l.downloads === 0 ? 'nothing downloaded yet' : `${l.downloads} ${l.downloads === 1 ? 'download' : 'downloads'}`}
                      {l.maxDownloads ? ` of ${l.maxDownloads}` : ''}
                    </small>
                  </div>
                  {l.state !== 'off' && (
                    <div className="mf-docs__buttons">
                      {l.state === 'on' && <button type="button" className="mf-btn mf-btn--whatsapp" disabled={busy} onClick={() => void shareLender(l.ref, l.lender)}><WhatsAppIcon /> Send link and code</button>}
                      <button type="button" className="mf-btn" disabled={busy} aria-haspopup="dialog" onClick={() => setShown({ is: 'link', link: l })}>Change<span className="mf-sr"> {l.lender}</span></button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
          <div><button type="button" className="mf-btn" disabled={busy} onClick={() => setShown({ is: 'new-link' })}>New link for another bank</button></div>
        </>
      )}

      {data.history.length > 0 && <History entries={data.history} />}
      {(r && data.isAdmin) || data.inside ? (
        <div className="mf-docs__foot">
          {data.inside && <button type="button" className="mf-link" onClick={() => setShown({ is: 'app' })}>Set up my authenticator on a new phone</button>}
          {r && data.isAdmin && (
            <button type="button" className="mf-link mf-docs__delete" disabled={busy} onClick={() => remove({ all: true }, "Delete all of this customer's documents, details and links for good? This cannot be undone.")}>
              Delete all documents
            </button>
          )}
        </div>
      ) : null}

      {shown?.is === 'ask' && <AskDialog data={data} busy={busy} onClose={() => setShown(null)} onAsk={ask} />}
      {shown?.is === 'customer' && (
        <Dialog title="Send the link to the customer" onClose={() => setShown(null)}>
          <ShareCard title="Message" message={shown.message} copy={shown.url} copyLabel="Copy link" phone={internationalDigits(shown.phone)} />
        </Dialog>
      )}
      {shown?.is === 'lender' && (
        <Dialog title={`Send to ${shown.lender}`} onClose={() => setShown(null)}>
          <p>Send two separate messages. The best way is the link by email and the code by WhatsApp.</p>
          <ShareCard title="1. The link" message={shown.linkMessage} copy={shown.url} copyLabel="Copy link" />
          <ShareCard title="2. The code" message={shown.codeMessage} copy={shown.code} copyLabel="Copy code" />
        </Dialog>
      )}
      {shown?.is === 'new-link' && <NewLink defaults={data.defaults} busy={busy} onClose={() => setShown(null)} onMake={newLink} />}
      {shown?.is === 'link' && (
        <ChangeLink
          link={shown.link} days={data.defaults.lenderDays} busy={busy} onClose={() => setShown(null)}
          onAction={(action, more, message) => simple(action === 'off' ? 'lender/off' : 'lender', { action, ref: shown.link.ref, ...more }, message)}
        />
      )}
      {(shown?.is === 'code' || shown?.is === 'app') && (
        <CodeDialog
          renew={shown.is === 'app'} onClose={() => setShown(null)}
          onOpen={() => {
            const then = shown.is === 'code' ? shown.then : null
            setShown(null)
            if (then) then()
            else {
              toast.success('Your new authenticator works. The old one does not any more.')
              void refresh()
            }
          }}
        />
      )}
    </Box>
  )
}

const Box = ({ status, busy = false, children }: { status?: ReactNode; busy?: boolean; children: ReactNode }) => (
  <section className="mf-docs" aria-labelledby="mf-docs" aria-busy={busy}>
    <h2 id="mf-docs" className="mf-lead__label">Documents {status}</h2>
    {children}
  </section>
)

function Details({ data, isAdmin, busy, onHide, onDownload, onRemove }: {
  data: StaffDetails; isAdmin: boolean; busy: boolean; onHide: () => void; onDownload: (what: string) => void; onRemove: (id: number, name: string) => void
}) {
  return (
    <div className="mf-docs__details">
      <table>
        <caption className="mf-sr">Files</caption>
        <tbody>
          {data.files.map((f) => (
            <tr key={f.id}>
              <th scope="row">{f.label}<small>{f.name}, {f.size}</small>{f.password && <small>Password of this file: <code>{f.password}</code></small>}</th>
              <td>
                <button type="button" className="mf-link" disabled={busy} onClick={() => onDownload(String(f.id))}>Download<span className="mf-sr"> {f.name}</span></button>
                {isAdmin && <button type="button" className="mf-link mf-docs__delete" disabled={busy} onClick={() => onRemove(f.id, f.name)}>Delete<span className="mf-sr"> {f.name}</span></button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {data.sections.map((s) => (
        <table key={s.title}>
          <caption>{s.title}</caption>
          <tbody>{s.rows.map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>)}</tbody>
        </table>
      ))}
      <div className="mf-docs__buttons">
        <button type="button" className="mf-btn" disabled={busy} onClick={() => onDownload('details.pdf')}>Details as PDF</button>
        <button type="button" className="mf-btn" onClick={onHide}>Hide details</button>
      </div>
    </div>
  )
}

const DAYS = [1, 3, 7, 14, 30]
const daysLabel = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`

function NewLink({ defaults, busy, onClose, onMake }: {
  defaults: DocumentsOverview['defaults']; busy: boolean; onClose: () => void; onMake: (link: { lender: string; days: number; maxDownloads: number | null }) => void
}) {
  const [lender, setLender] = useState('')
  const [days, setDays] = useState(defaults.lenderDays)
  const [max, setMax] = useState(defaults.maxDownloads ? String(defaults.maxDownloads) : '')
  return (
    <Dialog title="New link for a bank" onClose={onClose}>
      <StarNote />
      <label className="mf-field">
        <span>Bank and person<Star /></span>
        <input aria-required value={lender} maxLength={80} autoFocus placeholder="For example HDFC Bank, Vijay Nagar branch" onChange={(e) => setLender(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
      </label>
      <label className="mf-field">
        <span>Works for<Star /></span>
        <select aria-required value={days} onChange={(e) => setDays(Number(e.target.value))}>
          {[...new Set([...DAYS, defaults.lenderDays])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{daysLabel(n)}</option>)}
        </select>
      </label>
      <label className="mf-field">
        Downloads allowed (optional)
        <input value={max} inputMode="numeric" maxLength={3} onChange={(e) => setMax(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
        <small>A ZIP counts as one. Empty means no limit.</small>
      </label>
      <button type="button" className="mf-btn mf-btn--primary" disabled={busy || lender.trim().length < 2} onClick={() => onMake({ lender: lender.trim(), days, maxDownloads: Number(max) || null })}>Make the link</button>
    </Dialog>
  )
}

function ChangeLink({ link, days, busy, onClose, onAction }: {
  link: StaffLink; days: number; busy: boolean; onClose: () => void; onAction: (action: string, more: object, message: string) => void
}) {
  const [name, setName] = useState(link.lender)
  return (
    <Dialog title={link.lender} onClose={onClose}>
      <StarNote />
      <label className="mf-field">
        <span>Bank and person<Star /></span>
        <input aria-required value={name} maxLength={80} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
      </label>
      <button type="button" className="mf-btn mf-btn--primary" disabled={busy || name.trim().length < 2 || name.trim() === link.lender} onClick={() => onAction('rename', { lender: name.trim() }, 'Name saved')}>Save name</button>
      <ul className="mf-choices mf-docs__choices">
        <li><button type="button" disabled={busy} onClick={() => onAction('extend', {}, `Link works for ${daysLabel(days)} from now`)}>Extend: works for {daysLabel(days)} from now</button></li>
        <li><button type="button" disabled={busy} onClick={() => onAction('newcode', {}, 'New code made. Send it to the bank.')}>{link.state === 'locked' ? 'Unlock with a new code' : 'Make a new code (the old one stops)'}</button></li>
        <li><button type="button" className="mf-docs__delete" disabled={busy} onClick={() => window.confirm(`Switch off the link of ${link.lender}? Open pages close at once. This cannot be undone.`) && onAction('off', {}, 'Link switched off')}>Switch off for good</button></li>
      </ul>
    </Dialog>
  )
}

const SHOWN = 5
function History({ entries }: { entries: DocumentsOverview['history'] }) {
  const [all, setAll] = useState(false)
  return (
    <div className="mf-timeline">
      <h3>What happened with the documents</h3>
      <ol>
        {(all ? entries : entries.slice(0, SHOWN)).map((e) => (
          <li key={e.id} data-alert={e.alert || undefined}>
            <p>{e.text}</p>
            <small>{e.by}, <time dateTime={e.at}>{dateTimeLabel(e.at)}</time>{e.ip ? `, from ${e.ip}` : ''}</small>
          </li>
        ))}
      </ol>
      {entries.length > SHOWN && <button type="button" className="mf-link" onClick={() => setAll(!all)}>{all ? 'Show less' : `Show all ${entries.length}`}</button>}
    </div>
  )
}
