import { Container } from '@/components/ui/Section'
import { SiteLink } from '@/components/ui/SiteLink'
import type { SiteSettings } from '@/lib/data'

export function Announcement({ settings: { announcement } }: { settings: SiteSettings }) {
  if (!announcement?.enabled || !announcement.text) return null
  return (
    <aside aria-label="Announcement" className="on-deep no-print bg-deep text-small text-white">
      <Container className="py-1">
        {announcement.link ? (
          <SiteLink href={announcement.link} className="tap font-semibold underline underline-offset-4">
            {announcement.text}
          </SiteLink>
        ) : (
          <p className="py-2.5">{announcement.text}</p>
        )}
      </Container>
    </aside>
  )
}
