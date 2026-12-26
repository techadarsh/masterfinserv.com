'use client'

import { usePathname } from 'next/navigation'
import type { ComponentProps } from 'react'
import { SiteLink } from '@/components/ui/SiteLink'

/** Marks the link of the section the visitor is in. */
export function NavLink({ href, ...rest }: Omit<ComponentProps<'a'>, 'href'> & { href: string }) {
  const path = usePathname()
  const here = path === href || (href !== '/' && path.startsWith(`${href}/`))
  return <SiteLink href={href} aria-current={here ? 'page' : undefined} {...rest} />
}
