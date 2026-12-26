'use client'

import { useEffect } from 'react'
import { Button, LinkButton } from '@/components/ui/Button'
import { Container } from '@/components/ui/Section'

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error])
  return (
    <Container className="py-14 lg:py-22">
      <h1 className="display text-display">Something went wrong</h1>
      <p className="mt-4 max-w-[52ch] text-lead text-muted">
        This page could not be shown just now. Try again, or go back to the home page.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button onClick={reset}>Try again</Button>
        <LinkButton href="/" variant="secondary">
          Go to the home page
        </LinkButton>
      </div>
      {error.digest && <p className="mt-6 text-small text-muted">Reference: {error.digest}</p>}
    </Container>
  )
}
