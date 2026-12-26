'use client'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Dialog, Star, StarNote } from '../Dialog'
import { copyText, send } from './request'

type Status = { setUp: boolean; open: boolean; needsSetupCode: boolean }
type Setup = { key: string; url: string; qr: string[] }
type Screen = { is: 'loading' } | { is: 'code' } | { is: 'setup-code' } | { is: 'scan'; setup: Setup } | { is: 'recovery'; codes: string[] } | { is: 'failed'; message: string }

/** Asks for the authenticator code, or walks through setting the app up the first time. */
export function CodeDialog({ renew = false, onClose, onOpen }: { renew?: boolean; onClose: () => void; onOpen: () => void }) {
  const [screen, setScreen] = useState<Screen>({ is: 'loading' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const start = async (setupCode = '') => {
    setBusy(true)
    const answer = await send<Setup>('/users/authenticator/start', { setupCode })
    setBusy(false)
    if (answer.ok) {
      setError('')
      return setScreen({ is: 'scan', setup: answer.data })
    }
    if (answer.body.needsSetupCode) return setScreen({ is: 'setup-code' })
    setError(answer.message)
  }
  useEffect(() => {
    void (async () => {
      if (renew) return start()
      const answer = await send<Status>('/users/authenticator')
      if (!answer.ok) return setScreen({ is: 'failed', message: answer.message })
      if (answer.data.setUp) setScreen({ is: 'code' })
      else if (answer.data.needsSetupCode) setScreen({ is: 'setup-code' })
      else await start()
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when it opens
  }, [])

  const check = async (path: 'verify' | 'confirm', code: string) => {
    setBusy(true)
    const answer = await send<{ recovery?: string[]; recoveryLeft?: number }>(`/users/authenticator/${path}`, { code })
    setBusy(false)
    if (!answer.ok) return setError(answer.message)
    setError('')
    if (answer.data.recovery) setScreen({ is: 'recovery', codes: answer.data.recovery })
    else onOpen()
  }

  const title = screen.is === 'code' ? 'Enter your authenticator code' : screen.is === 'recovery' ? 'Save your recovery codes' : 'Set up your authenticator app'
  return (
    // With the recovery codes on the screen, a tap next to the box must not lose them.
    <Dialog title={title} onClose={screen.is === 'recovery' ? () => {} : onClose}>
      <div className="mf-code">
        {screen.is === 'loading' && <p role="status">One moment</p>}
        {screen.is === 'failed' && <p role="alert" className="mf-error">{screen.message}</p>}
        {screen.is === 'code' && (
          <>
            <p>Customers&apos; papers need a second key. Open the authenticator app on your phone and type the 6 digits you see for Master FinServ.</p>
            <CodeBox label="Code" error={error} busy={busy} button="Open" digits onDone={(code) => void check('verify', code)}>
              Phone lost? Type one of your recovery codes instead, or ask an admin for a new set-up code.
            </CodeBox>
          </>
        )}
        {screen.is === 'setup-code' && (
          <>
            <p>To open customers&apos; papers you need an authenticator app on your phone. An admin has to allow this first.</p>
            <CodeBox label="Set-up code from an admin" error={error} busy={busy} button="Continue" onDone={(code) => void start(code)}>
              Admins find it under Settings &gt; Team logins, on your name.
            </CodeBox>
          </>
        )}
        {screen.is === 'scan' && (
          <>
            <ol className="mf-code__steps">
              <li>Install <strong>Google Authenticator</strong> (or a similar app) on your phone.</li>
              <li>
                In the app, add an account and scan this picture.
                <Qr rows={screen.setup.qr} />
                <span>On the same phone? <a href={screen.setup.url}>Open it in the app</a> or type this key:</span>
                <code>{screen.setup.key}</code>
              </li>
              <li>Type the 6 digits that the app shows now.</li>
            </ol>
            <CodeBox label="Code" error={error} busy={busy} button="Finish" digits onDone={(code) => void check('confirm', code)} />
          </>
        )}
        {screen.is === 'recovery' && <Recovery codes={screen.codes} onDone={onOpen} />}
      </div>
    </Dialog>
  )
}

/** Not a <form>: this dialog sits inside Payload's own form. */
function CodeBox({ label, error, busy, button, digits = false, children, onDone }: {
  label: string; error: string; busy: boolean; button: string; digits?: boolean; children?: ReactNode; onDone: (code: string) => void
}) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  useEffect(() => {
    if (error) input.current?.select()
  }, [error])
  const done = () => {
    if (text.trim() && !busy) onDone(text.trim())
  }
  return (
    <>
      <StarNote />
      <label className="mf-field" htmlFor={id}>
        <span>{label}<Star /></span>
        <input
          id={id} ref={input} value={text} autoFocus aria-required maxLength={20} autoComplete="one-time-code" inputMode={digits ? 'numeric' : 'text'} aria-describedby={`${id}-more`}
          aria-invalid={error ? true : undefined}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            done()
          }}
        />
        <small id={`${id}-more`}>{error ? <span role="alert" className="mf-error">{error} </span> : null}{children}</small>
      </label>
      {digits && children ? <button type="button" className="mf-link" onClick={() => input.current && (input.current.inputMode = 'text', input.current.focus())}>Type a recovery code</button> : null}
      <button type="button" className="mf-btn mf-btn--primary" disabled={busy || !text.trim()} onClick={done}>{busy ? 'Checking' : button}</button>
    </>
  )
}

function Qr({ rows }: { rows: string[] }) {
  const path = rows.flatMap((row, y) => [...row].flatMap((on, x) => (on === '1' ? [`M${x} ${y}h1v1h-1z`] : []))).join('')
  return (
    <svg className="mf-code__qr" viewBox={`0 0 ${rows.length} ${rows.length}`} role="img" aria-label="Picture to scan with the authenticator app" shapeRendering="crispEdges">
      <rect width="100%" height="100%" fill="#fff" /><path d={path} fill="#000" />
    </svg>
  )
}

function Recovery({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)
  return (
    <>
      <p>If you lose your phone, each of these codes opens the papers <strong>once</strong>. Write them down or print them and keep them away from this computer. They are not shown again.</p>
      <ul className="mf-code__recovery">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
      <button type="button" className="mf-btn" onClick={() => void copyText(codes.join('\n')).then(setCopied)}>{copied ? 'Copied' : 'Copy the codes'}</button>
      <StarNote />
      <label className="mf-code__check"><input type="checkbox" aria-required checked={saved} onChange={(e) => setSaved(e.target.checked)} /> <span>I have saved these codes<Star /></span></label>
      <button type="button" className="mf-btn mf-btn--primary" disabled={!saved} onClick={onDone}>Go on</button>
    </>
  )
}
