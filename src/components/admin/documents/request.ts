'use client'

/** Calls the documents endpoints. The answer says when an authenticator code is needed, so the caller can ask for it. */
export type Reply<T> = { ok: true; data: T } | { ok: false; status: number; stepUp: boolean; message: string; body: Record<string, unknown> }

export async function send<T>(path: string, body?: unknown): Promise<Reply<T>> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
    })
  } catch {
    return { ok: false, status: 0, stepUp: false, message: 'No connection. Check the internet and try again.', body: {} }
  }
  const data = ((await res.json().catch(() => null)) ?? {}) as Record<string, unknown>
  if (res.ok) return { ok: true, data: data as T }
  const message = res.status === 401 ? 'You are signed out. Sign in again.' : typeof data.message === 'string' ? data.message : 'Something went wrong. Nothing was changed.'
  return { ok: false, status: res.status, stepUp: data.stepUp === true, message, body: data }
}

/** Works also where the browser refuses the clipboard, for example on a plain http address. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const box = document.createElement('textarea')
    box.value = text
    box.style.position = 'fixed'
    box.style.opacity = '0'
    ;(document.querySelector('dialog[open]') ?? document.body).append(box)
    box.select()
    const done = document.execCommand('copy')
    box.remove()
    return done
  }
}

/**
 * Opens the WhatsApp app itself. A wa.me address would send the message, with the secret link in it, through a web
 * server first and leave it in the browser's history.
 */
export const whatsappApp = (text: string, phone = ''): string =>
  `whatsapp://send?${phone ? `phone=${phone}&` : ''}text=${encodeURIComponent(text)}`
