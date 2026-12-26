'use client'

import { useRef, type ReactNode } from 'react'
import { CloseIcon, MenuIcon } from '@/components/ui/icons'

const ID = 'site-menu'
const iconButton = 'inline-flex size-12 items-center justify-center rounded-field text-ink'

/**
 * A native popover: opens without JavaScript, closes with Escape and gives focus back to the button.
 * The script only adds closing after a tap on a link and when focus leaves.
 */
export function MobileMenu({ top, children }: { top: ReactNode; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  return (
    <div className="lg:hidden">
      <button type="button" popoverTarget={ID} aria-label="Open menu" className={`${iconButton} -mr-3`}>
        <MenuIcon width={26} height={26} />
      </button>
      <div
        ref={panel}
        id={ID}
        popover="auto"
        role="dialog"
        aria-label="Menu"
        className="menu bg-paper text-text"
        onToggle={(e) => e.newState === 'open' && close.current?.focus()}
        onClick={(e) => (e.target as Element).closest('a') && panel.current?.hidePopover()}
        onBlur={(e) => {
          if (e.relatedTarget && !panel.current?.contains(e.relatedTarget)) panel.current?.hidePopover()
        }}
      >
        <div className="flex h-16 items-center justify-between border-b border-rule px-4 sm:px-6">
          {top}
          <button
            ref={close}
            type="button"
            popoverTarget={ID}
            popoverTargetAction="hide"
            aria-label="Close menu"
            className={`${iconButton} -mr-3`}
          >
            <CloseIcon width={26} height={26} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
