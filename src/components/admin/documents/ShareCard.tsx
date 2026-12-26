'use client'
import { useState } from 'react'
import { WhatsAppIcon } from '../icons'
import { copyText, whatsappApp } from './request'

/** One message, ready to send. The link and the code are two cards, because they must travel in two messages. */
export function ShareCard({ title, message, copy, copyLabel, phone }: { title: string; message: string; copy: string; copyLabel: string; phone?: string }) {
  const [said, setSaid] = useState('')
  const put = async (text: string, done: string) => setSaid((await copyText(text)) ? done : 'Could not copy. Select the text and copy it by hand.')
  return (
    <div className="mf-share">
      <h3>{title}</h3>
      <pre tabIndex={0}>{message}</pre>
      <div>
        <a className="mf-btn mf-btn--whatsapp" href={whatsappApp(message, phone)}><WhatsAppIcon /> Open WhatsApp</a>
        <button type="button" className="mf-btn" onClick={() => void put(message, 'Message copied')}>Copy message</button>
        <button type="button" className="mf-btn" onClick={() => void put(copy, `${copyLabel.replace(/^Copy /, '').replace(/^./, (c) => c.toUpperCase())} copied`)}>{copyLabel}</button>
      </div>
      <p role="status">{said || 'WhatsApp did not open? Copy the message and paste it there.'}</p>
    </div>
  )
}
