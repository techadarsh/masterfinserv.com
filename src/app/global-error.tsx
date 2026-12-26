'use client'

// Shown only when the frame of the page itself fails, so it cannot rely on the site's styles or data.
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en-IN">
      <body style={{ margin: 0, padding: '48px 20px', fontFamily: 'system-ui, sans-serif', color: '#101b3b', lineHeight: 1.6 }}>
        <title>Something went wrong</title>
        <main style={{ maxWidth: 560, margin: '0 auto' }}>
          <h1 style={{ color: '#071a5e' }}>Something went wrong</h1>
          <p>The website could not be shown just now. Please try again in a few minutes.</p>
          <button
            type="button"
            onClick={reset}
            style={{ minHeight: 48, padding: '0 24px', border: 0, borderRadius: 4, background: '#0b2a9b', color: '#fff', font: 'inherit', fontWeight: 700, cursor: 'pointer' }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  )
}
