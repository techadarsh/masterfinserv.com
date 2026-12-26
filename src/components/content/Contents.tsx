type Item = { id: string; text: string }

const Links = ({ items }: { items: Item[] }) => (
  <ul>
    {items.map((h) => (
      <li key={h.id}>
        <a href={`#${h.id}`} className="tap py-1 leading-snug text-ink underline-offset-4 hover:underline">
          {h.text}
        </a>
      </li>
    ))}
  </ul>
)

/** Links to the h2 headings of a long page. Folded on phones, where the list would push the text off the screen. */
export function Contents({ items }: { items: Item[] }) {
  if (items.length < 2) return null
  return (
    <nav aria-label="On this page" className="border-y-2 border-deep lg:border-b lg:border-b-rule lg:py-3">
      <details className="accordion lg:hidden">
        <summary className="flex min-h-13 items-center justify-between font-bold text-deep">
          On this page
          <svg viewBox="0 0 16 16" className="sign size-4 shrink-0 text-ink" aria-hidden="true">
            <path d="M8 1v14M1 8h14" stroke="currentColor" strokeWidth="2" />
          </svg>
        </summary>
        <div className="pb-3">
          <Links items={items} />
        </div>
      </details>
      <div className="max-lg:hidden">
        <p className="py-1 font-bold text-deep">On this page</p>
        <Links items={items} />
      </div>
    </nav>
  )
}
