import { ChatIcon, PhoneIcon } from '@/components/ui/icons'
import { SiteLink } from '@/components/ui/SiteLink'
import type { SiteSettings } from '@/lib/data'
import { contactLinks } from './contact'

const item = 'flex min-h-13 items-center justify-center gap-1.5 rounded-field font-bold leading-tight max-[400px]:text-small max-[340px]:[&>svg]:hidden'

/** Phones only. CSS hides it while a form field has focus or the menu is open. */
export function StickyBar({ settings }: { settings: SiteSettings }) {
  const { tel, whatsapp } = contactLinks(settings)
  return (
    <nav
      aria-label="Contact"
      className="sticky-bar no-print fixed inset-x-0 bottom-0 z-10 border-t border-rule bg-paper px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-2 lg:hidden"
    >
      <div className="mx-auto flex max-w-xl gap-2">
        {tel && (
          <a href={tel} className={`${item} flex-1 text-ink ring-2 ring-inset ring-ink`}>
            <PhoneIcon width={18} height={18} /> Call
          </a>
        )}
        {whatsapp && (
          <SiteLink href={whatsapp} className={`${item} flex-[1.35] bg-whatsapp text-white`}>
            <ChatIcon width={18} height={18} /> WhatsApp
          </SiteLink>
        )}
        <SiteLink href="/apply" className={`${item} flex-[1.6] bg-ink px-1 text-center text-white`}>
          Check eligibility
        </SiteLink>
      </div>
    </nav>
  )
}
