/** The video id in any usual YouTube link, or null for anything else. */
export function youtubeId(url: string): string | null {
  let u: URL
  try {
    u = new URL(url.trim())
  } catch {
    return null
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
  const host = u.hostname.replace(/^(www|m)\./, '')
  const [first, second] = u.pathname.split('/').filter(Boolean)
  const id =
    host === 'youtu.be'
      ? first
      : host === 'youtube.com' || host === 'youtube-nocookie.com'
        ? first === 'watch'
          ? u.searchParams.get('v')
          : first === 'shorts' || first === 'embed' || first === 'live'
            ? second
            : null
        : null
  return id && /^[\w-]{11}$/.test(id) ? id : null
}
