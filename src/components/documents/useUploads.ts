'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { fileSize } from '@/lib/documents/size'
import { sniff, SNIFF_BYTES } from '@/lib/documents/sniff'
import type { CustomerFile } from '@/lib/documents/steps'
import { hasPassword, upload } from './api'

export type Upload = {
  id: string
  type: string
  file: File
  replaces: number | null
  share: number
  status: 'waiting' | 'sending' | 'paused' | 'refused'
  message: string
}

const RETRY_MS = [2_000, 5_000, 15_000, 30_000]

const newId = (): string => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('')

/** Why a file cannot be sent, known before any data is used. */
async function problemWith(file: File, maxBytes: number): Promise<string> {
  if (!file.size) return 'This file is empty. Please choose it again.'
  if (file.size > maxBytes) return `This file has ${fileSize(file.size)}. The limit is ${fileSize(maxBytes)}. Take a new photo, or save the paper as a smaller PDF.`
  try {
    if (!sniff(new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer())))
      return 'We can only take a PDF or a photo. Please take a photo of the paper, or save it as PDF.'
  } catch {
    return 'Your phone could not open this file. Please choose it again.'
  }
  return ''
}

/**
 * Sends files one after the other, also while the customer goes on to the next screen. A broken connection only pauses:
 * the same file is sent again with the same number, so it never arrives twice.
 */
export function useUploads({ maxBytes, active, onDone, onClosed }: {
  maxBytes: number
  active: boolean
  onDone: (type: string, file: CustomerFile, needsPassword: boolean) => void
  onClosed: () => void
}) {
  const [list, setList] = useState<Upload[]>([])
  const busy = useRef(false)
  const tries = useRef(new Map<string, number>())
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const change = useCallback((id: string, more: Partial<Upload>) => setList((l) => l.map((u) => (u.id === id ? { ...u, ...more } : u))), [])
  const resume = useCallback(() => {
    clearTimeout(timer.current)
    setList((l) => l.map((u) => (u.status === 'paused' ? { ...u, status: 'waiting', message: '' } : u)))
  }, [])

  const add = useCallback(async (type: string, files: File[], replaces: number | null = null) => {
    for (const file of files) {
      const message = await problemWith(file, maxBytes)
      setList((l) => [...l, { id: newId(), type, file, replaces, share: 0, status: message ? 'refused' : 'waiting', message }])
    }
  }, [maxBytes])
  const drop = useCallback((id: string) => setList((l) => l.filter((u) => u.id !== id)), [])

  useEffect(() => {
    const next = active && !busy.current ? list.find((u) => u.status === 'waiting') : undefined
    if (!next) return
    busy.current = true
    void (async () => {
      change(next.id, { status: 'sending', share: 0 })
      const query = new URLSearchParams({ type: next.type, id: next.id, ...(next.replaces && { replaces: String(next.replaces) }) })
      const answer = await upload<{ file: CustomerFile }>(`files?${query}`, next.file, (share) => change(next.id, { share }))
      busy.current = false
      if (answer.ok) {
        const locked = answer.data.file.pdf && (await hasPassword(next.file))
        onDone(next.type, answer.data.file, locked)
        return drop(next.id)
      }
      if (answer.status === 401) {
        change(next.id, { status: 'waiting' })
        return onClosed()
      }
      if (answer.status !== 0 && answer.status < 500) return change(next.id, { status: 'refused', message: answer.message })
      const n = tries.current.get(next.id) ?? 0
      tries.current.set(next.id, n + 1)
      change(next.id, { status: 'paused', message: answer.offline ? 'No internet. We will try again by ourselves.' : 'It did not work yet. We will try again by ourselves.' })
      clearTimeout(timer.current)
      timer.current = setTimeout(resume, RETRY_MS[Math.min(n, RETRY_MS.length - 1)])
    })()
  }, [list, active, change, drop, onDone, onClosed, resume])

  useEffect(() => {
    window.addEventListener('online', resume)
    return () => {
      window.removeEventListener('online', resume)
      clearTimeout(timer.current)
    }
  }, [resume])

  const unsent = list.some((u) => u.status !== 'refused')
  useEffect(() => {
    if (!unsent) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsent])

  return { list, add, drop, resume, unsent }
}
