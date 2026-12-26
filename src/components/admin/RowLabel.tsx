'use client'
import { useRowLabel } from '@payloadcms/ui'

/** Shows what a row is about instead of "Question 01". */
export function RowLabel({ noun }: { noun: string }) {
  const { data, rowNumber } = useRowLabel<Record<string, unknown>>()
  const text = ['label', 'title', 'heading', 'name', 'q', 'keyword', 'path', 'text', 'email', 'value', 'days', 'caption']
    .map((key) => data?.[key])
    .find((v): v is string => typeof v === 'string' && !!v.trim())
  return <span>{text ? text.slice(0, 80) : `${noun} ${(rowNumber ?? 0) + 1}`}</span>
}
