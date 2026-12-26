import { draftMode } from 'next/headers'

/** Says that the page on screen may differ from what visitors see. */
export async function PreviewBar() {
  if (!(await draftMode()).isEnabled) return null
  return (
    <aside aria-label="Preview" className="on-deep no-print bg-deep text-white">
      <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-x-6 px-4 py-1 sm:px-6 lg:px-8">
        <p className="py-2 font-semibold">Preview: you are seeing saved drafts. Visitors see only what is published.</p>
        {/* A plain link: this must be a full request so the cookie is cleared. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/api/preview/exit" className="tap font-bold underline underline-offset-4">
          Exit preview
        </a>
      </div>
    </aside>
  )
}
