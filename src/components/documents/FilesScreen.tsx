'use client'
import { useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Field, Input, StarNote } from '@/components/ui/Field'
import { fileSize } from '@/lib/documents/size'
import type { CustomerFile, CustomerStep } from '@/lib/documents/steps'
import { call } from './api'
import { Buttons, Notice, Tick, Title } from './parts'
import type { Upload } from './useUploads'

const ACCEPT = '.pdf,application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif,.heic'

export function FilesScreen({ step: s, number, of, maxBytes, uploads, names, locked, onAdd, onDrop, onRetry, onRemoved, onPassword, onNext, onBack, onClosed }: {
  step: CustomerStep
  number: number
  of: number
  maxBytes: number
  uploads: Upload[]
  /** Names of files added on this visit. The server never tells them. */
  names: Record<number, string>
  /** PDFs that need a password. */
  locked: number[]
  onAdd: (files: File[], replaces: number | null) => void
  onDrop: (id: string) => void
  onRetry: () => void
  onRemoved: (id: number) => void
  onPassword: (id: number, saved: boolean) => void
  onNext: () => void
  onBack: () => void
  onClosed: () => void
}) {
  const camera = useRef<HTMLInputElement>(null)
  const chooser = useRef<HTMLInputElement>(null)
  const replaces = useRef<number | null>(null)
  const [message, setMessage] = useState('')
  const [said, setSaid] = useState('')
  const files = s.files ?? []
  const leaving = new Set([...files.map((f) => f.replaces), ...uploads.map((u) => u.replaces)])
  const count = files.filter((f) => !leaving.has(f.id)).length + uploads.filter((u) => u.status !== 'refused').length
  const room = (s.max ?? 1) - count

  const pick = (input: HTMLInputElement | null, old: number | null = null) => {
    replaces.current = old
    input?.click()
  }
  const picked = (input: HTMLInputElement) => {
    const chosen = Array.from(input.files ?? [])
    input.value = '' // so that the same file can be chosen again
    if (!chosen.length) return
    const allowed = replaces.current ? 1 : Math.max(room, 0)
    setMessage(chosen.length > allowed ? `You can add only ${allowed} more here, so we took the first ${allowed === 1 ? 'one' : allowed}.` : '')
    onAdd(chosen.slice(0, allowed), replaces.current)
  }
  const remove = async (f: CustomerFile) => {
    const answer = await call(`files/${f.id}/remove`, {})
    if (answer.ok) {
      onRemoved(f.id)
      setSaid('File removed')
    } else if (answer.status === 401) onClosed()
    else setMessage(answer.message)
  }

  return (
    <div>
      <Title step={number} of={of} required={s.required}>{s.title}</Title>
      {s.help && <p>{s.help}</p>}
      {s.helpUrl && (
        <p className="mt-1">
          <a href={s.helpUrl} target="_blank" rel="noopener noreferrer" className="link tap">Open {new URL(s.helpUrl).hostname.replace(/^www\./, '')}</a>
        </p>
      )}
      {s.required ? <StarNote className="mt-3">means we need this paper.</StarNote> : <p className="mt-3 text-muted">You can leave this out if you do not have it.</p>}

      {(files.length > 0 || uploads.length > 0) && (
        <ul className="mt-6 border-t-2 border-deep" aria-label="Your files">
          {files.map((f, i) => (
            <li key={f.id} className="border-b border-rule py-3">
              <div className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-field bg-wash text-ink"><Tick /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{names[f.id] ?? `File ${i + 1}`}</p>
                  <p className="text-small text-muted">
                    {leaving.has(f.id) ? 'Will be replaced when you send' : f.earlier ? 'Sent earlier' : 'Saved'}, {f.kind}, {fileSize(f.size)}
                  </p>
                </div>
                {!leaving.has(f.id) &&
                  (f.earlier ? (
                    <button type="button" className="link tap" onClick={() => pick(chooser.current, f.id)}>Replace<span className="sr-only"> file {i + 1}</span></button>
                  ) : (
                    <button type="button" className="link tap" onClick={() => void remove(f)}>Remove<span className="sr-only"> file {i + 1}</span></button>
                  ))}
              </div>
              {f.pdf && !f.earlier && (
                <PdfPassword file={f} needed={locked.includes(f.id)} onSaved={(saved) => onPassword(f.id, saved)} onClosed={onClosed} />
              )}
            </li>
          ))}
          {uploads.map((u) => (
            <li key={u.id} className="border-b border-rule py-3">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{u.file.name}</p>
                  {u.message ? (
                    <p role={u.status === 'refused' ? 'alert' : 'status'} className={u.status === 'refused' ? 'text-small font-semibold text-error' : 'text-small text-muted'}>{u.message}</p>
                  ) : (
                    <p className="figures text-small text-muted">{u.status === 'sending' ? (u.share >= 1 ? 'Saving' : `Sending, ${Math.floor(u.share * 100)}% of ${fileSize(u.file.size)}`) : 'Waiting for its turn'}</p>
                  )}
                </div>
                {u.status === 'paused' && <button type="button" className="link tap" onClick={onRetry}>Try now</button>}
                {u.status !== 'sending' && <button type="button" className="link tap" onClick={() => onDrop(u.id)}>Remove<span className="sr-only"> {u.file.name}</span></button>}
              </div>
              {u.status !== 'refused' && (
                <div role="progressbar" aria-label={`Sending ${u.file.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(u.share * 100)} className="mt-2 h-2 rounded-field bg-rule">
                  <div className="h-2 rounded-field bg-ink transition-[width] duration-200" style={{ width: `${Math.max(2, u.share * 100)}%` }} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="sr-only" role="status">{said}</p>
      {message && <Notice tone="error" className="mt-5">{message}</Notice>}

      {room > 0 ? (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Button variant={count ? 'secondary' : 'primary'} onClick={() => pick(camera.current)}>
            {count ? 'Take one more photo' : 'Take a photo'}
          </Button>
          <Button variant="secondary" onClick={() => pick(chooser.current)}>{count ? 'Choose one more file' : 'Choose a file'}</Button>
        </div>
      ) : (
        <p className="mt-5 text-muted">{s.max === 1 ? 'One file is enough here.' : `This is the most you can add here (${s.max} files).`}</p>
      )}
      <p className="mt-3 text-small text-muted">PDF or photo, each up to {fileSize(maxBytes)}{(s.min ?? 1) > 1 ? `. We need at least ${s.min} files` : ''}.</p>
      {/* Hidden, and pressed by the buttons above: the browser's own file button cannot be translated or made larger. */}
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" tabIndex={-1} aria-hidden="true" data-testid="camera" onChange={(e) => picked(e.target)} />
      <input ref={chooser} type="file" accept={ACCEPT} multiple={(s.max ?? 1) > 1} className="hidden" tabIndex={-1} aria-hidden="true" data-testid="chooser" onChange={(e) => picked(e.target)} />

      <Buttons>
        <Button variant={s.done || uploads.some((u) => u.status !== 'refused') ? 'primary' : 'secondary'} onClick={onNext}>
          {s.done || uploads.some((u) => u.status !== 'refused') ? 'Continue' : 'Skip for now'}
        </Button>
        <Button variant="secondary" onClick={onBack}>Back</Button>
      </Buttons>
    </div>
  )
}

function PdfPassword({ file, needed, onSaved, onClosed }: { file: CustomerFile; needed: boolean; onSaved: (saved: boolean) => void; onClosed: () => void }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async (password: string) => {
    if (busy) return
    if (!password) return setError('Please write the password first.')
    setBusy(true)
    const answer = await call<{ password: boolean }>(`files/${file.id}/password`, { password })
    setBusy(false)
    if (answer.ok) {
      setOpen(false)
      setText('')
      setError('')
      onSaved(true)
    } else if (answer.status === 401) onClosed()
    else setError(answer.message)
  }
  if (file.password && !open)
    return (
      <p className="mt-1 flex flex-wrap items-center gap-x-4 pl-12 text-small text-muted">
        Password saved
        <button type="button" className="link tap" onClick={() => setOpen(true)}>Change it</button>
      </p>
    )
  if (!needed && !open)
    return <button type="button" className="link tap ml-12 text-small" onClick={() => setOpen(true)}>This PDF opens with a password</button>
  return (
    <div className="mt-2 bg-wash p-4">
      <Field id={id} label="Password of this PDF" error={error} help="Banks often use your date of birth or PAN. The lender needs it to open the file. This is not your bank login password: never write that here.">
        {(control) => (
          <Input
            {...control} type="text" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={100} value={text}
            onChange={(e) => {
              setText(e.target.value)
              setError('')
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void save(text.trim())
            }}
          />
        )}
      </Field>
      <Button className="mt-4 max-sm:w-full" variant="secondary" aria-disabled={busy} onClick={() => void save(text.trim())}>{busy ? 'Saving' : 'Save password'}</Button>
    </div>
  )
}
