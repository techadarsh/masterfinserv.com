import type { Media } from '@/payload-types'

/**
 * A picture from the panel. Uses the smaller copies made on upload, so it needs no script and no resizing server.
 * Give `sizes` when the picture is not full width.
 */
export function MediaImage({
  media,
  sizes = '100vw',
  className,
  priority = false,
}: {
  media: Media
  sizes?: string
  className?: string
  /** For the one picture at the top of a page: load it first. */
  priority?: boolean
}) {
  if (!media.url || !media.width || !media.height || !media.mimeType?.startsWith('image/')) return null
  const copies = [media.sizes?.thumb, media.sizes?.card, media.sizes?.hero].filter((s) => s?.url && s.width)
  return (
    // eslint-disable-next-line @next/next/no-img-element -- see above
    <img
      src={copies.at(-1)?.url ?? media.url}
      srcSet={copies.length > 1 ? copies.map((s) => `${s!.url} ${s!.width}w`).join(', ') : undefined}
      sizes={copies.length > 1 ? sizes : undefined}
      alt={media.alt}
      width={media.width}
      height={media.height}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      className={className}
    />
  )
}
