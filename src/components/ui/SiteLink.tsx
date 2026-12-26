import Link from 'next/link'
import type { ComponentProps } from 'react'

const isPage = (href: string) => href.startsWith('/') && !href.startsWith('//')

/** Every link on the site. Inside pages open without a reload; other sites open in a new tab. */
export function SiteLink({ href, children, ...rest }: Omit<ComponentProps<'a'>, 'href'> & { href: string }) {
  if (isPage(href))
    return (
      <Link href={href} prefetch={false} {...rest}>
        {children}
      </Link>
    )
  const external = /^https?:/.test(href)
  return (
    <a href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} {...rest}>
      {children}
    </a>
  )
}
