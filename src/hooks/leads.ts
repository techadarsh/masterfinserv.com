import type { CollectionBeforeChangeHook, CollectionBeforeValidateHook } from 'payload'
import { has } from '@/access/roles'
import { formatDate } from '@/lib/format'
import { normaliseMobile } from '@/lib/phone'
import type { Lead } from '@/payload-types'
import { STAGES } from '@/lib/leads/stages'

type Note = NonNullable<Lead['notes']>[number]
type Activity = NonNullable<Lead['activity']>[number]

const idOf = (value: unknown): number | string | null =>
  value && typeof value === 'object' ? (value as { id: number }).id : ((value as number | null | undefined) ?? null)

const stageLabel = (value: unknown) => STAGES.find((s) => s.value === value)?.label ?? String(value)

export const tidyLead: CollectionBeforeValidateHook = ({ data }) => {
  if (typeof data?.phone === 'string') data.phone = normaliseMobile(data.phone) ?? data.phone.trim()
  return data
}

/** Notes: author and time come from the login, and only an admin can change or remove a saved note. */
export function mergeNotes(
  incoming: Note[] | null | undefined,
  saved: Note[] | null | undefined,
  author: string,
  canRewrite: boolean,
  now: string,
): Note[] {
  const before = saved ?? []
  const known = new Map(before.map((n) => [n.id, n]))
  const list = incoming ?? []
  const stamped = list.map((n) => {
    const old = n.id ? known.get(n.id) : undefined
    if (old) return canRewrite ? { ...old, text: n.text } : old
    return { ...n, author, at: now }
  })
  if (canRewrite) return stamped
  return [...before, ...stamped.filter((n) => !n.id || !known.has(n.id))]
}

export const MAX_ACTIVITY = 200

/** Writes the automatic history. Runs after field access, so people cannot forge entries. */
export const trackLead: CollectionBeforeChangeHook<Lead> = async ({ data, originalDoc, operation, req }) => {
  const now = new Date().toISOString()
  const by = (req.user as { name?: string; email?: string } | null)?.name || req.user?.email || 'Website'
  const canRewrite = !req.user || has(req.user, 'admin')
  if (data.notes !== undefined) data.notes = mergeNotes(data.notes, originalDoc?.notes, by, canRewrite, now)

  const events: string[] = []
  if (operation === 'create') {
    data.lastEnquiryAt ??= now
    if (req.user) events.push('Lead added by hand')
  } else {
    if (data.stage && data.stage !== originalDoc?.stage)
      events.push(`Stage: ${stageLabel(originalDoc?.stage)} to ${stageLabel(data.stage)}`)
    if (data.priority && data.priority !== originalDoc?.priority) events.push(`Priority: ${data.priority}`)
    if (data.followUpAt !== undefined && (data.followUpAt ?? null) !== (originalDoc?.followUpAt ?? null))
      events.push(data.followUpAt ? `Follow-up set for ${formatDate(data.followUpAt)}` : 'Follow-up cleared')
  }

  if (data.assignedTo !== undefined && idOf(data.assignedTo) !== idOf(originalDoc?.assignedTo)) {
    const id = idOf(data.assignedTo)
    const person = id
      ? await req.payload.findByID({ collection: 'users', id, depth: 0, disableErrors: true, req, overrideAccess: true })
      : null
    data.assignedToName = person?.name ?? null
    events.push(person ? `Assigned to ${person.name}` : 'Not assigned to anyone')
  }

  if (events.length) {
    const history = data.activity ?? originalDoc?.activity ?? []
    data.activity = [...history, ...events.map((text): Activity => ({ text, by, at: now }))].slice(-MAX_ACTIVITY)
  }
  return data
}
