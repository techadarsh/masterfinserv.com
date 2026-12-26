/** Links to the h2 headings of a long page. */
export function Contents({ items }: { items: { id: string; text: string }[] }) {
  if (items.length < 2) return null
  return (
    <nav aria-labelledby="contents-title" className="border-y-2 border-deep py-3 lg:border-b lg:border-b-rule">
      <p id="contents-title" className="py-1 font-bold text-deep">
        On this page
      </p>
      <ul>
        {items.map((h) => (
          <li key={h.id}>
            <a href={`#${h.id}`} className="tap py-1 leading-snug text-ink underline-offset-4 hover:underline">
              {h.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
