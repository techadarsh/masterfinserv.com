import { Link } from '@payloadcms/ui'
import { Logo, LogoMark } from '@/components/brand/Logo'

export function LoginLogo() {
  return (
    <div className="mf-login-brand">
      <Logo />
      <p>Sign in to manage leads and the website.</p>
    </div>
  )
}

export function BrandIcon() {
  return <LogoMark width={26} height={26} />
}

export function NavBrand() {
  return (
    <div className="mf-nav-brand">
      <Link href="/admin" prefetch={false} aria-label="Master FinServe, home">
        <Logo />
      </Link>
      <Link href="/admin" prefetch={false} className="mf-nav-home">
        Home
      </Link>
    </div>
  )
}
