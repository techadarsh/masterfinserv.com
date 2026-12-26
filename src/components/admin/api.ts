'use client'

/** Calls our own API with the login cookie. Throws an Error whose message can be shown to the person. */
export async function api<T>(path: string, init: { method?: 'GET' | 'POST' | 'PATCH'; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method: init.method ?? 'GET',
      credentials: 'same-origin',
      headers: init.body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: init.signal,
    })
  } catch (error) {
    if (init.signal?.aborted) throw error
    throw new Error('No connection. Check the internet and try again.')
  }
  const json: unknown = await res.json().catch(() => null)
  if (res.ok) return json as T
  if (res.status === 401) throw new Error('You are signed out. Sign in again.')
  throw new Error(readError(json) ?? 'Something went wrong. Nothing was changed.')
}

/** The most exact message Payload gives: the field's own text before the general one. */
export function readError(json: unknown): string | null {
  const first = (json as { errors?: { message?: string; data?: { errors?: { message?: string }[] } }[] } | null)?.errors?.[0]
  return first?.data?.errors?.[0]?.message ?? first?.message ?? null
}

export const messageOf = (error: unknown): string => (error instanceof Error ? error.message : 'Something went wrong.')
