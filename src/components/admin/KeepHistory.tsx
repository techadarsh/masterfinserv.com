'use client'
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'

/**
 * Payload 3.97 rewrites the address of a freshly loaded list before Next.js is listening, which wipes the state Next
 * keeps in the history entry. The Back button then changes the address but not the page. This puts the state back:
 * layout effects run before every effect, and a parent's effect runs after those of its children.
 */
export function KeepHistory({ children }: { children?: ReactNode }) {
  const saved = useRef<unknown>(null)
  useLayoutEffect(() => {
    saved.current = window.history.state
  }, [])
  useEffect(() => {
    if (window.history.state === null && saved.current)
      History.prototype.replaceState.call(window.history, saved.current, '', window.location.href)
  }, [])
  return children
}
