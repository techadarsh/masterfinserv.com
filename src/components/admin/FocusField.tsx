'use client'
import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'

/** Lets a link open one field: ?tab=Contact&focus=contact.address. Used by the setup list on the home page. */
export function FocusField({ children }: { children?: ReactNode }) {
  const params = useSearchParams()
  const pathname = usePathname()
  const focus = params.get('focus')
  const tab = params.get('tab')

  useEffect(() => {
    if (!focus) return
    const id = `field-${focus.replaceAll('.', '__')}`
    let tries = 0
    const timer = setInterval(() => {
      const field = document.getElementById(id)
      if (!field) {
        const button = [...document.querySelectorAll<HTMLElement>('.tabs-field__tab-button')].find((b) => b.textContent?.trim() === tab)
        if (button && !button.classList.contains('tabs-field__tab-button--active')) button.click()
        if (++tries > 50) clearInterval(timer)
        return
      }
      clearInterval(timer)
      field.scrollIntoView({ block: 'center' })
      const target = field.matches('input, textarea') ? field : field.querySelector<HTMLElement>('input, textarea, button')
      target?.focus({ preventScroll: true })
      field.closest('.field-type')?.classList.add('mf-pointed')
    }, 120)
    return () => clearInterval(timer)
  }, [focus, tab, pathname])

  return children
}
