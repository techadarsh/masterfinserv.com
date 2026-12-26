/** Calls from the customer's page to our own server. `offline` means nothing arrived, so it is safe to try again. */
export type Answer<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; offline: boolean; message: string; fields: Record<string, string>; missing: string[] }

const NO_NET = 'No internet just now. Nothing is lost. Please try again.'

const failed = (status: number, body: unknown): Answer<never> => {
  const { message, fields, missing } = (body ?? {}) as { message?: string; fields?: Record<string, string>; missing?: string[] }
  return {
    ok: false, status, offline: status === 0,
    message: status === 0 ? NO_NET : message || 'Something went wrong on our side. Please try again.',
    fields: fields ?? {}, missing: missing ?? [],
  }
}

export const base = (): string => window.location.pathname.replace(/\/+$/, '')

export async function call<T>(path: string, body?: unknown): Promise<Answer<T>> {
  try {
    const res = await fetch(`${base()}/${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'X-Requested-With': 'documents', ...(body !== undefined && { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
      cache: 'no-store',
    })
    const data: unknown = await res.json().catch(() => null)
    return res.ok ? { ok: true, data: data as T } : failed(res.status, data)
  } catch {
    return failed(0, null)
  }
}

/** One file as the body of one request. XMLHttpRequest, because only it can say how much has been sent. */
export function upload<T>(path: string, file: File, onProgress: (share: number) => void): Promise<Answer<T>> {
  return new Promise((resolve) => {
    const x = new XMLHttpRequest()
    x.open('POST', `${base()}/${path}`)
    x.setRequestHeader('X-Requested-With', 'documents')
    x.setRequestHeader('X-File-Name', encodeURIComponent(file.name.slice(0, 200)))
    x.setRequestHeader('Content-Type', 'application/octet-stream')
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total)
    x.onload = () => {
      let data: unknown = null
      try {
        data = JSON.parse(x.responseText)
      } catch {
        // Not our answer, for example an error page of the network.
      }
      resolve(x.status >= 200 && x.status < 300 && data ? { ok: true, data: data as T } : failed(x.status, data))
    }
    x.onerror = x.onabort = x.ontimeout = () => resolve(failed(0, null))
    x.send(file)
  })
}

/** Kept for this tab only, so that a phone that closes the page while the camera is open loses nothing. */
export const memory = {
  read: (key: string): string => {
    try {
      return sessionStorage.getItem(`mfs${base()}${key}`) ?? ''
    } catch {
      return ''
    }
  },
  write: (key: string, value: string) => {
    try {
      if (value) sessionStorage.setItem(`mfs${base()}${key}`, value)
      else sessionStorage.removeItem(`mfs${base()}${key}`)
    } catch {
      // Private mode in some browsers: the page still works, only a reload forgets.
    }
  },
}

/** Tells the customer about a password only when the PDF really has one. Looks for the mark in the file, on the phone. */
export async function hasPassword(file: File): Promise<boolean> {
  try {
    return new TextDecoder('latin1').decode(await file.arrayBuffer()).includes('/Encrypt')
  } catch {
    return false
  }
}
