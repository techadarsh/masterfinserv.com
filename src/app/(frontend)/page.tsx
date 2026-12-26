import { getActiveOffers, getHome, getProducts, getSettings } from '@/lib/data'
import { formatRateRange } from '@/lib/format'

/** Placeholder that proves content reaches the site. The real design replaces it. */
export default async function HomePage() {
  const [settings, home, products, offers] = await Promise.all([
    getSettings(),
    getHome(),
    getProducts(),
    getActiveOffers(),
  ])
  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="text-3xl font-bold">{settings.business.name}</h1>
      <p>{settings.business.tagline}</p>
      <h2 className="mt-6 text-xl font-bold">Loan types</h2>
      <ul>
        {products.map((p) => (
          <li key={p.id}>
            {p.name} {formatRateRange(p.rateMin, p.rateMax)}
          </li>
        ))}
      </ul>
      <p>
        {home.sections.length} home sections, {offers.length} live offers
      </p>
      <p>{settings.compliance?.disclaimer}</p>
    </main>
  )
}
