'use client'
import { useState } from 'react'
import { CodeDialog } from './CodeDialog'
import { send } from './request'

export function TeamAuthenticatorClient({ userId, setUp, self }: { userId: number; setUp: boolean; self: boolean }) {
  const [asking, setAsking] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const reset = async () => {
    const answer = await send<{ code: string }>('/users/authenticator/reset', { userId })
    if (answer.ok) {
      setError('')
      return setCode(answer.data.code)
    }
    if (answer.stepUp) return setAsking(true)
    setError(answer.message)
  }
  return (
    <div className="mf-team-code mf-field">
      <span>Authenticator app for customers&apos; papers</span>
      <small>
        {setUp ? 'Set up.' : 'Not set up yet.'}{' '}
        {self ? 'You set it up yourself, in the documents box of any lead.' : setUp ? 'Give a new code only when this person has lost the phone: the old app stops working.' : 'This person needs a set-up code from you before they can open documents.'}
      </small>
      {!self && !code && (
        <button type="button" className="mf-btn" onClick={() => (!setUp || window.confirm('The app this person uses now stops working. Go on?')) && void reset()}>
          {setUp ? 'Reset and make a new set-up code' : 'Make a set-up code'}
        </button>
      )}
      {code && <p role="status" className="mf-team-code__new">Set-up code: <strong>{code}</strong><small>Tell it to this person only. It works once, for 48 hours.</small></p>}
      {error && <p role="alert" className="mf-error">{error}</p>}
      {asking && (
        <CodeDialog
          onClose={() => setAsking(false)}
          onOpen={() => {
            setAsking(false)
            void reset()
          }}
        />
      )}
    </div>
  )
}
