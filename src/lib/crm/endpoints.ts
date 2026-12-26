import type { Endpoint, PayloadHandler, PayloadRequest } from 'payload'
import { has } from '@/access/roles'
import type { Lead, Offer } from '@/payload-types'
import { boardData, deskPage, isStage, LIST_SIZE, readFilters } from './desk'
import { copyForPublishing, extendedEnd, hasPendingDraft } from './offers'
import { teamMembers } from './team'

const refuse = (status: number, message: string) => Response.json({ message, errors: [{ message }] }, { status })
const noStore = { headers: { 'Cache-Control': 'no-store' } }

/** Endpoints are not covered by a collection's access rules, so each one names its roles here. */
const only =
  (roles: ('admin' | 'editor' | 'staff')[], handler: PayloadHandler): PayloadHandler =>
  (req) =>
    has(req.user, ...roles) ? handler(req) : refuse(403, 'You are not allowed to do this.')

const body = async (req: PayloadRequest): Promise<Record<string, unknown>> => {
  try {
    const data: unknown = await req.json?.()
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

const idParam = (req: PayloadRequest): number | null => {
  const id = Number(req.routeParams?.id)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

const positive = (value: string | null): number | undefined => {
  const n = Number(value)
  return Number.isInteger(n) && n > 0 ? n : undefined
}

export const leadEndpoints: Endpoint[] = [
  {
    // The board (every column), one longer column (?stage=new&limit=50) or one page of the list (?page=2).
    path: '/desk',
    method: 'get',
    handler: only(['admin', 'staff'], async (req) => {
      const params = req.searchParams
      const filters = readFilters(params)
      const page = positive(params.get('page'))
      const stage = params.get('stage')
      if (stage && !isStage(stage)) return refuse(400, 'No such stage.')
      if (isStage(stage)) return Response.json(await deskPage(req, filters, { stage, limit: positive(params.get('limit')) }), noStore)
      if (page) return Response.json(await deskPage(req, filters, { page, limit: LIST_SIZE }), noStore)
      return Response.json(await boardData(req, filters), noStore)
    }),
  },
  {
    path: '/team',
    method: 'get',
    handler: only(['admin', 'staff'], async (req) => Response.json({ members: await teamMembers(req.payload, req.user) }, noStore)),
  },
  {
    // Adds one note, or lets an admin remove one, without sending the whole list back and forth.
    path: '/:id/note',
    method: 'post',
    handler: only(['admin', 'staff'], async (req) => {
      const id = idParam(req)
      const { text, remove } = await body(req)
      const note = typeof text === 'string' ? text.trim() : ''
      if (!id || (!note && typeof remove !== 'string')) return refuse(400, 'Write a note first.')
      if (typeof remove === 'string' && !has(req.user, 'admin')) return refuse(403, 'Only an admin can remove a note.')
      const own = { collection: 'leads', id, depth: 0, user: req.user, overrideAccess: false, req } as const
      const lead = await req.payload.findByID({ ...own, select: { notes: true }, disableErrors: true })
      if (!lead) return refuse(404, 'This lead no longer exists.')
      const kept = (lead.notes ?? []).filter((n) => n.id !== remove)
      const doc = await req.payload.update({
        ...own,
        data: { notes: note ? [...kept, { text: note } as NonNullable<Lead['notes']>[number]] : kept },
      })
      return Response.json({ doc })
    }),
  },
]

export const offerEndpoints: Endpoint[] = [
  {
    // End an offer now, or give it seven more days. Only the end date changes: text that is still a draft stays one.
    path: '/:id/end-date',
    method: 'post',
    handler: only(['admin', 'editor'], async (req) => {
      const id = idParam(req)
      const { action } = await body(req)
      if (!id || (action !== 'end' && action !== 'extend')) return refuse(400, 'Unknown action.')
      const own = { collection: 'offers', id, depth: 0, user: req.user, overrideAccess: false, req } as const
      const live = await req.payload.findByID({ ...own, disableErrors: true })
      if (!live) return refuse(404, 'This offer no longer exists.')
      if (live._status !== 'published') return refuse(400, 'Publish this offer first.')
      const now = new Date()
      if (action === 'extend' && !live.endsAt) return refuse(400, 'This offer has no end date, so it stays until you end it.')
      if (action === 'end' && live.startsAt && new Date(live.startsAt) > now) return refuse(400, 'This offer has not started yet.')
      const endsAt = action === 'end' ? now.toISOString() : extendedEnd(live.endsAt!, now)

      const latest: Offer = await req.payload.findByID({ ...own, draft: true })
      const doc = await req.payload.update({ ...own, data: { ...copyForPublishing(live), endsAt, _status: 'published' } })
      if (hasPendingDraft(live, latest))
        await req.payload.update({ ...own, data: { ...copyForPublishing(latest), endsAt, _status: 'draft' }, draft: true })
      return Response.json({ doc })
    }),
  },
]
