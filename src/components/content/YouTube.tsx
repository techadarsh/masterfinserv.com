'use client'

import { useState } from 'react'

/** A still picture until the visitor asks for the video: no YouTube script or cookie before that. */
export function YouTube({ id, title }: { id: string; title: string }) {
  const [playing, setPlaying] = useState(false)
  return (
    <div className="relative aspect-video overflow-hidden rounded-field bg-deep">
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="absolute inset-0 size-full border-0"
          ref={(frame) => frame?.focus()}
        />
      ) : (
        <button type="button" onClick={() => setPlaying(true)} aria-label={`Play video: ${title}`} className="on-deep group absolute inset-0 size-full">
          {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own small still */}
          <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" decoding="async" onError={(e) => (e.currentTarget.hidden = true)} className="size-full object-cover" />
          <span className="absolute bottom-3 left-3 flex min-h-12 items-center gap-3 rounded-field bg-deep px-4 font-bold text-white group-hover:bg-ink">
            <svg viewBox="0 0 12 14" className="h-3.5 w-3" aria-hidden="true">
              <path d="M0 0l12 7-12 7z" fill="currentColor" />
            </svg>
            Play video
          </span>
        </button>
      )}
    </div>
  )
}
