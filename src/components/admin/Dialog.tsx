'use client'
import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CloseIcon } from './icons'

/** The star on what must be filled in. Screen readers hear it from the control itself. */
export const Star = () => <span aria-hidden="true" className="mf-star">{'\u00a0*'}</span>
export const StarNote = () => <p className="mf-star-note"><span className="mf-star">*</span> means you must fill it in.</p>

/**
 * The browser's own modal: it keeps the focus inside, closes with Escape and gives the focus back. It hangs on the body,
 * because a lead's page is one big form and browsers keep the submit of a form inside a form to themselves.
 */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  // Layout effect: it has to close before the element leaves the page, or the focus is not given back.
  useLayoutEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => dialog?.close()
  }, [])
  return createPortal(
    <dialog
      ref={ref}
      className="mf-dialog"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="mf-dialog__body">
        <header>
          <h2 id={id}>{title}</h2>
          <button type="button" className="mf-icon-btn" onClick={onClose} aria-label="Close">
            <CloseIcon />
          </button>
        </header>
        {children}
      </div>
    </dialog>,
    document.body,
  )
}
