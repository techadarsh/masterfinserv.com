'use client'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Field, FieldError, Input, Star, StarNote } from '@/components/ui/Field'
import { DETAIL_GROUPS, groupOf, type Values } from '@/lib/documents/form'
import { SITE_NAME } from '@/lib/documents/policy'
import { enoughFiles, type CustomerFile, type CustomerStep, type CustomerView } from '@/lib/documents/steps'
import { normaliseMobile } from '@/lib/phone'
import { call, memory } from './api'
import { DetailsScreen } from './DetailsScreen'
import { FilesScreen } from './FilesScreen'
import { Buttons, Notice, Tick, Title } from './parts'
import { useUploads } from './useUploads'

type Open = Extract<CustomerView, { state: 'open' }>
type Phase = 'loading' | 'no-link' | 'confirm' | 'offline' | 'open' | 'sent' | 'closed'
/** The list, a step key, or the last screen. */
const LIST = 'list'
const SEND = 'send'

/** Phones are often shared: nothing stays on it once the customer is through. */
const forget = () => {
  for (const key of ['secret', 'screen', ...DETAIL_GROUPS.map((g) => `draft:${g.key}`)]) memory.write(key, '')
}

export function CustomerApp({ whatsapp }: { whatsapp: string | null }) {
  const [phase, setPhase] = useState<Phase>('loading')
  const [view, setView] = useState<Open | null>(null)
  const [screen, setScreen] = useState(LIST)
  const [reason, setReason] = useState('')
  const [typed, setTyped] = useState<Record<string, Values>>({})
  const [names, setNames] = useState<Record<number, string>>({})
  const [locked, setLocked] = useState<number[]>([])
  const secret = useRef('')

  const show = useCallback((v: CustomerView) => {
    if (v.state === 'sent') {
      forget()
      setPhase('sent')
      return
    }
    setView(v)
    // Where the phone was before it closed the page, and what was typed there but not yet saved.
    const last = memory.read('screen')
    if (last === SEND || v.steps.some((s) => s.key === last)) setScreen(last)
    const drafts = v.steps.flatMap((s) => {
      const key = s.key.replace('details:', '')
      const saved = s.kind === 'details' && memory.read(`draft:${key}`)
      return saved ? [[key, JSON.parse(saved) as Values] as const] : []
    })
    setTyped((t) => ({ ...Object.fromEntries(drafts), ...t }))
    setPhase('open')
  }, [])

  const load = useCallback(async () => {
    const answer = await call<CustomerView>('state')
    if (answer.ok) return show(answer.data)
    if (answer.offline || answer.status >= 500) {
      setReason(answer.message)
      return setPhase('offline')
    }
    setPhase(secret.current ? 'confirm' : 'no-link')
  }, [show])

  useEffect(() => {
    // The secret leaves the address bar at once: it must not end up in a screenshot, the history or a shared address.
    const fromLink = window.location.hash.slice(1)
    if (fromLink) {
      memory.write('secret', fromLink)
      window.history.replaceState(null, '', window.location.pathname)
    }
    secret.current = fromLink || memory.read('secret')
    void Promise.resolve().then(load)
    const back = (e: PopStateEvent) => setScreen((e.state as { screen?: string } | null)?.screen ?? LIST)
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [load])

  /** The phone's Back button goes to the screen before, not out of the page. */
  const go = (to: string) => {
    window.history.pushState({ screen: to }, '', window.location.pathname)
    memory.write('screen', to)
    setScreen(to)
  }

  const onClosed = useCallback(() => {
    setReason('For your safety the page was closed after a pause. Confirm your number to go on. Everything you saved is still there.')
    setPhase(secret.current ? 'confirm' : 'no-link')
  }, [])
  const changeFiles = useCallback((type: string, change: (files: CustomerFile[]) => CustomerFile[]) => {
    setView((v) => v && {
      ...v,
      steps: v.steps.map((s) => {
        if (s.key !== `file:${type}`) return s
        const files = change(s.files ?? [])
        return { ...s, files, done: enoughFiles(files, s.min ?? 1, v.again) }
      }),
    })
  }, [])
  const pending = useRef(new Map<string, string>())
  const onDone = useCallback((type: string, file: CustomerFile, needsPassword: boolean) => {
    const name = pending.current.get(type)
    if (name) setNames((n) => ({ ...n, [file.id]: name }))
    if (needsPassword) setLocked((l) => [...l, file.id])
    changeFiles(type, (files) => [...files.filter((f) => f.id !== file.id), file])
  }, [changeFiles])
  const uploads = useUploads({ maxBytes: view?.maxBytes ?? 10 * 1024 * 1024, active: phase === 'open', onDone, onClosed })
  const sending = uploads.list.find((u) => u.status === 'sending')
  useEffect(() => {
    if (sending) pending.current.set(sending.type, sending.file.name)
  }, [sending])

  const help = whatsapp && (
    <p className="mt-10 border-t border-rule pt-4 text-small text-muted">
      Do you need help?{' '}
      <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="link tap">Message us on WhatsApp</a>
    </p>
  )

  if (phase === 'loading') return <p role="status" className="py-10 text-muted">Opening your page</p>
  if (phase === 'offline')
    return (
      <div>
        <Title>The page could not open</Title>
        <p>{reason}</p>
        <Buttons><Button onClick={() => { setPhase('loading'); void load() }}>Try again</Button></Buttons>
        {help}
      </div>
    )
  if (phase === 'no-link')
    return (
      <div>
        <Title>Open the link from our message</Title>
        <p>This address is not complete. Please go back to the message from {SITE_NAME} and tap the whole link there.</p>
        <p className="mt-3">If it still does not work, ask us for a new link.</p>
        {help}
      </div>
    )
  if (phase === 'closed')
    return (
      <div>
        <Title>The page is closed on this phone</Title>
        <p>Everything you saved is safe with us. To go on, open the link from our message again.</p>
        {help}
      </div>
    )
  if (phase === 'sent')
    return (
      <div>
        <span className="mb-4 grid size-14 place-items-center rounded-panel bg-ink text-white"><Tick className="size-8" /></span>
        <Title>We have everything</Title>
        <p>Thank you. Your details and documents have reached {SITE_NAME} safely.</p>
        <h2 className="mt-8 text-title font-bold">What happens now</h2>
        <p className="mt-2">We check the papers and send them to the lender. We will call you if something is missing.</p>
        <Notice className="mt-6">We never ask for an OTP, PIN, card number or bank login, and you never have to pay us. If somebody asks, please call us.</Notice>
        <p className="mt-6">You can close this page now.</p>
        {help}
      </div>
    )
  if (phase === 'confirm' || !view)
    return (
      <>
        <Confirm reason={reason} secret={() => secret.current} onOpen={(v) => { setReason(''); show(v) }} />
        {help}
      </>
    )

  const { steps } = view
  const index = steps.findIndex((s) => s.key === screen)
  const step = steps[index]
  /** Straight to the end when nothing after it is open, for example after adding the one paper that was missing. */
  const after = (i: number) => go(steps.slice(i + 1).some((s) => !s.done) ? steps[i + 1]!.key : SEND)
  const back = () => go(steps[(index < 0 ? steps.length : index) - 1]?.key ?? LIST)
  const waiting = uploads.list.filter((u) => u.status !== 'refused').length
  const finish = async () => {
    forget()
    await call('leave', {})
    setPhase('closed')
  }

  let content
  if (step?.kind === 'details') {
    const group = groupOf(step.key.slice(8))!
    content = (
      <DetailsScreen
        key={step.key} group={group} step={index + 1} of={steps.length} done={step.done} values={typed[group.key]}
        onValues={(values) => setTyped((t) => ({ ...t, [group.key]: values }))}
        onSaved={() => {
          setView({ ...view, steps: steps.map((s) => (s === step ? { ...s, done: true } : s)) })
          after(index)
        }}
        onBack={back} onSkip={() => after(index)} onClosed={onClosed}
      />
    )
  } else if (step) {
    const type = step.key.slice(5)
    content = (
      <FilesScreen
        key={step.key} step={step} number={index + 1} of={steps.length} maxBytes={view.maxBytes} names={names} locked={locked}
        uploads={uploads.list.filter((u) => u.type === type)}
        onAdd={(files, replaces) => void uploads.add(type, files, replaces)} onDrop={uploads.drop} onRetry={uploads.resume}
        onRemoved={(id) => changeFiles(type, (files) => files.filter((f) => f.id !== id))}
        onPassword={(id, saved) => changeFiles(type, (files) => files.map((f) => (f.id === id ? { ...f, password: saved } : f)))}
        onNext={() => after(index)} onBack={back} onClosed={onClosed}
      />
    )
  } else if (screen === SEND)
    content = <SendScreen key={SEND} view={view} waiting={waiting} onGo={go} onBack={back} onClosed={onClosed} onSent={() => show({ state: 'sent' })} />
  else content = <ListScreen key={LIST} view={view} waiting={waiting} onGo={go} onClose={() => void finish()} />

  return (
    <>
      {content}
      {help}
    </>
  )
}

function Confirm({ reason, secret, onOpen }: { reason: string; secret: () => string; onOpen: (view: CustomerView) => void }) {
  const [mobile, setMobile] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const open = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const fail = (message: string) => {
      setError(message)
      input.current?.focus()
    }
    if (!normaliseMobile(mobile)) return fail('Write your 10-digit mobile number, for example 98765 43210.')
    setBusy(true)
    const answer = await call<CustomerView>('open', { secret: secret(), mobile })
    setBusy(false)
    if (answer.ok) onOpen(answer.data)
    else fail(answer.message)
  }
  return (
    <form onSubmit={open} noValidate>
      <Title>{reason ? 'Please confirm your number again' : 'Send your documents for your loan'}</Title>
      {reason ? <Notice className="mb-6">{reason}</Notice> : (
        <p className="mb-6">{SITE_NAME} has sent you this private page. First we make sure that it is really you.</p>
      )}
      <StarNote className="mb-5" />
      <Field id="mobile" label="Your mobile number" help={`The number you gave ${SITE_NAME} for your loan enquiry.`} error={error} required>
        {(control) => (
          <Input
            {...control} ref={input} type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210" value={mobile}
            onChange={(e) => {
              setMobile(e.target.value)
              setError('')
            }}
          />
        )}
      </Field>
      <Buttons><Button type="submit" aria-disabled={busy}>{busy ? 'Checking' : 'Continue'}</Button></Buttons>
      <p className="mt-6 text-small text-muted">We never ask for an OTP, PIN, card number or bank login. You do not have to pay anything.</p>
    </form>
  )
}

const stateOf = (s: CustomerStep): string => (s.done ? 'Done' : s.required ? 'To do' : 'If you have it')

function StepList({ steps, onGo }: { steps: CustomerStep[]; onGo: (key: string) => void }) {
  return (
    <>
      {steps.some((s) => s.required) && <StarNote className="mb-3">means we need it.</StarNote>}
      <ol className="border-t-2 border-deep">
        {steps.map((s) => (
          <li key={s.key} className="border-b border-rule">
            <button type="button" onClick={() => onGo(s.key)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left hover:bg-wash">
              <span className={s.done ? 'grid size-7 shrink-0 place-items-center rounded-field bg-ink text-white' : 'size-7 shrink-0 rounded-field border-2 border-line'}>
                {s.done && <Tick />}
              </span>
              <span className="flex-1 font-semibold text-deep">{s.title}{s.required && <Star />}</span>
              <span className={s.done ? 'text-small text-muted' : 'text-small font-semibold text-ink'}>{stateOf(s)}</span>
            </button>
          </li>
        ))}
      </ol>
    </>
  )
}

function ListScreen({ view, waiting, onGo, onClose }: { view: Open; waiting: number; onGo: (key: string) => void; onClose: () => void }) {
  const next = view.steps.find((s) => !s.done && s.required)
  const begun = view.steps.some((s) => s.done)
  return (
    <div>
      <Title>{view.again ? 'We need a few more papers' : begun ? 'Your list' : 'This is what we need'}</Title>
      {view.note && (
        <Notice className="mb-6">
          <p className="font-semibold">Message from {SITE_NAME}</p>
          <p className="whitespace-pre-line">{view.note}</p>
        </Notice>
      )}
      {!begun && !view.again && (
        <p className="mb-6">It takes about 10 to 15 minutes. You can stop at any time and go on later with the same link: what you have saved stays saved.</p>
      )}
      <StepList steps={view.steps} onGo={onGo} />
      {waiting > 0 && <p role="status" className="mt-4 text-muted">{waiting === 1 ? 'One file is still being sent.' : `${waiting} files are still being sent.`} Please keep this page open.</p>}
      <Buttons>
        <Button onClick={() => onGo(next?.key ?? SEND)}>{!next ? 'Check and send' : begun ? 'Continue' : 'Start'}</Button>
        {begun && !waiting && <Button variant="secondary" onClick={onClose}>Stop and close on this phone</Button>}
      </Buttons>
      {!begun && (
        <p className="mt-6 text-small text-muted">
          Your papers are locked with encryption. Only {SITE_NAME} and the lender for your loan can open them. We never ask for an OTP, PIN, card number or bank login.
        </p>
      )}
    </div>
  )
}

function SendScreen({ view, waiting, onGo, onBack, onClosed, onSent }: {
  view: Open; waiting: number; onGo: (key: string) => void; onBack: () => void; onClosed: () => void; onSent: () => void
}) {
  const [agree, setAgree] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const box = useRef<HTMLInputElement>(null)
  const missing = view.steps.filter((s) => s.required && !s.done)

  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || waiting) return
    if (!agree) {
      setError('Please tick this box so that we may send your papers to the lender.')
      return box.current?.focus()
    }
    setBusy(true)
    setMessage('')
    const answer = await call<CustomerView>('submit', { agree: true })
    setBusy(false)
    if (answer.ok || answer.status === 409) return onSent()
    if (answer.status === 401) return onClosed()
    setMessage(answer.message)
  }

  if (missing.length && !waiting)
    return (
      <div>
        <Title>{missing.length === 1 ? 'One thing is still missing' : `${missing.length} things are still missing`}</Title>
        <StepList steps={missing} onGo={onGo} />
        <p className="mt-5 text-muted">If you do not have one of these papers, please message us. We will change your list.</p>
        <Buttons>
          <Button onClick={() => onGo(missing[0]!.key)}>Go to {missing.length === 1 ? 'it' : 'the first one'}</Button>
          <Button variant="secondary" onClick={() => onGo(LIST)}>See the whole list</Button>
        </Buttons>
      </div>
    )
  return (
    <form onSubmit={send} noValidate>
      <Title>Check and send</Title>
      <StepList steps={view.steps} onGo={onGo} />
      <p className="mt-4">After you send, this link closes. If something changes later, call us and we open it again.</p>
      <div className="mt-6 bg-wash p-4">
        <label className="flex cursor-pointer gap-3">
          <input
            ref={box} type="checkbox" checked={agree} required aria-invalid={error ? true : undefined} aria-describedby={error ? 'agree-error' : undefined}
            onChange={(e) => {
              setAgree(e.target.checked)
              setError('')
            }}
            className="mt-0.5 size-6 shrink-0 accent-ink"
          />
          <span>{view.consentText}<Star /></span>
        </label>
        <FieldError id="agree">{error}</FieldError>
        <a href="/privacy-policy" target="_blank" rel="noopener" className="link tap ml-9 mt-1">Read the Privacy Policy</a>
      </div>
      {waiting > 0 && <Notice className="mt-5"><p role="status">{waiting === 1 ? 'One file is' : `${waiting} files are`} still being sent. Please wait a moment and keep this page open.</p></Notice>}
      {message && <Notice tone="error" className="mt-5">{message}</Notice>}
      <Buttons>
        <Button type="submit" aria-disabled={busy || waiting > 0} className="aria-disabled:cursor-default aria-disabled:opacity-60">{busy ? 'Sending' : 'Send my documents'}</Button>
        <Button variant="secondary" onClick={onBack}>Back</Button>
      </Buttons>
    </form>
  )
}
