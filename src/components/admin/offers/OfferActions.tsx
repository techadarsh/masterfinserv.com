'use client'
import { toast, useDocumentInfo, useFormModified, useRouteCache } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import type { DefaultCellComponentProps } from 'payload'
import { useState } from 'react'
import { formatDate } from '@/lib/format'
import { OFFER_STATE_LABELS, offerState } from '@/lib/offers'
import type { Offer } from '@/payload-types'
import { api, messageOf } from '../api'

type OfferLike = Pick<Offer, 'id' | '_status' | 'startsAt' | 'endsAt'>

/** A published offer with newer unpublished changes arrives as a "draft", but visitors still see the published one. */
const fromRow = (row: Record<string, unknown>): { offer: OfferLike; changed: boolean } => {
  const offer = row as OfferLike & { _displayStatus?: string }
  const changed = offer._displayStatus === 'changed'
  return { changed, offer: changed ? { ...offer, _status: 'published' } : offer }
}

function OfferActions({ offer, waiting = false, onChanged }: { offer: OfferLike; waiting?: boolean; onChanged: (doc: Offer) => void }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const state = offerState(offer)

  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    try {
      await work()
    } catch (error) {
      toast.error(messageOf(error))
    } finally {
      setBusy(false)
    }
  }
  const setEnd = (action: 'end' | 'extend') =>
    run(async () => {
      const { doc } = await api<{ doc: Offer }>(`/offers/${offer.id}/end-date`, { method: 'POST', body: { action } })
      toast.success(action === 'end' ? 'Offer ended. Visitors no longer see it.' : `Offer runs until ${formatDate(doc.endsAt)}.`)
      onChanged(doc)
    })
  const duplicate = () =>
    run(async () => {
      const { doc } = await api<{ doc: Offer }>(`/offers/${offer.id}/duplicate?depth=0`, { method: 'POST', body: {} })
      toast.success('Copy saved as a draft. Change it, then publish.')
      router.push(`/admin/collections/offers/${doc.id}`)
    })

  return (
    <div className="mf-offer-actions">
      {(state === 'live' || state === 'expired' || state === 'scheduled') && offer.endsAt && (
        <button type="button" className="mf-btn" disabled={busy || waiting} onClick={() => void setEnd('extend')}>Extend 7 days</button>
      )}
      {state === 'live' && <button type="button" className="mf-btn" disabled={busy || waiting} onClick={() => void setEnd('end')}>End now</button>}
      <button type="button" className="mf-btn" disabled={busy || waiting} onClick={() => void duplicate()}>Duplicate</button>
    </div>
  )
}

export function OfferActionsCell({ rowData }: DefaultCellComponentProps) {
  const { clearRouteCache } = useRouteCache()
  return <OfferActions offer={fromRow(rowData).offer} onChanged={clearRouteCache} />
}

/** Same buttons on the offer page. They act on the saved offer, so they wait while there are unsaved changes. */
export function OfferDocumentActions() {
  const { id, data, hasPublishedDoc } = useDocumentInfo()
  const modified = useFormModified()
  if (!id || !data) return null
  return <OfferActions offer={{ ...(data as OfferLike), _status: hasPublishedDoc ? 'published' : 'draft' }} waiting={modified} onChanged={() => window.location.reload()} />
}

export function OfferStatusCell({ rowData }: DefaultCellComponentProps) {
  const { offer, changed } = fromRow(rowData)
  const state = offerState(offer)
  return (
    <>
      <span className="mf-status" data-state={state}>{OFFER_STATE_LABELS[state]}</span>
      {changed && <span className="mf-changed">Changes not published</span>}
    </>
  )
}
