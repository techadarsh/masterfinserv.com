import { Prose, type RichTextValue } from '@/components/ui/Prose'
import { getSiteMap } from '@/lib/data'
import { resolveLink } from '@/lib/links'

/** Long text from the panel, as the site shows it: links to unpublished pages become plain words. */
export async function PageText({ value, className }: { value?: RichTextValue | null; className?: string }) {
  const map = await getSiteMap()
  return <Prose value={value} className={className} resolve={(href) => resolveLink(href, map)} />
}
