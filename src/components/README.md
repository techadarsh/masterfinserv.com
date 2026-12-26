# Components

Look and rules: `docs/ARCHITECTURE.md`, "Design direction" and "Compliance rules". Tokens are in `src/app/(frontend)/globals.css`.

- `brand/` logo and guilloche. `ui/` small parts. `site/` header, footer, enquiry form. `sections/` home page blocks.
- Everything is a server component except `RangeField`, `EnquiryForm`, `FillSentence`, `MobileMenu`, `NavLink`, `Analytics`, `OfferStrip`. Keep it so: Next and React alone are about 135 kB of script.
- Parts that take data return nothing when it is empty. Do not add "coming soon".

## Tokens
Colours: `ink deep wash paper text muted rule line marigold whatsapp error`. Marigold is for offers only, green for WhatsApp only.
Text: `text-small text-body text-lead text-title text-heading text-display`. Add `display` for expanded headings and `figures` for numbers in columns.
Others: `rounded-field`, `rounded-panel`, `cut-corner`, `link` (text link), `tap` (44px high), `control` (form box), `on-deep` (white focus ring).

## A normal page
```tsx
export const generateMetadata = () => buildMetadata({ path: '/loans', title: 'Loans', description: '…' })
// Detail pages: buildMetadata({ path, title, description, meta: doc.meta, image: doc.cover, article: {…} })

<Container className="py-8"><Breadcrumbs items={[{ label: 'Loans', href: '/loans' }]} /></Container>
<Section heading="Documents" body="Keep these ready." tone="wash" layout="aside">…</Section>
<EnquiryPanel heading="Ask about this loan" prefill={{ loan: product.slug }} />
```
`Section`: `tone` paper, wash or deep; `layout` stack or aside (heading in a left column). Each page has one `h1`, outside `Section`.
`Breadcrumbs` adds Home and the JSON-LD. More builders in `@/lib/seo`: `<JsonLd data={articleJsonLd({…})} />`, `financialServiceJsonLd(settings)` (null without an address).

## Parts
```tsx
<LinkButton href="/apply">Check eligibility</LinkButton>            // variant: primary secondary whatsapp light
<SiteLink href="/offers" className="link tap">See offers</SiteLink>   // use for every link

<RuledTable caption="Rates" head={['Loan', 'Interest a year']} rows={[['Home loan', '7.5% to 15.25%']]} numeric={[1]} stack />
<RateNote asOf={product.ratesAsOf} />                                 // next to every rate; oldestDate([...]) for lists
<Accordion items={faqs.map((f) => ({ id: f.id, title: f.question, content: f.answer }))} />
<Prose value={post.content} />                                        // headingsOf(post.content) for a contents list
<MediaImage media={post.cover} sizes="(min-width: 768px) 720px, 100vw" priority />

<Field id="city" label="City" help="Where you live" error={error}>
  {(control) => <Input {...control} name="city" />}
</Field>
<Select options={[{ label: 'Home loan', value: 'home-loan' }]} placeholder="Choose one" />
<RangeField label="Amount" format="amount" min={50000} max={5000000} step={10000} value={amount} onChange={setAmount} />
```
`RangeField` formats: `amount` (reads "10 lakh"), `percent`, `months`, `number`. The parent keeps the value.

## Ready to use on other pages
`sections/OfferCoupon` (offer; `OfferStrip` is its one-line form at the top of the hero), `sections/PostList` (posts), `sections/Lenders` → `LenderGrid`, `sections/Testimonials` → `TestimonialList`, `sections/EnquiryPanel`, `site/contact` → `contactLinks(settings)`, `showPhone`.

## Enquiry form
Link to it with values: `/apply?loan=home-loan&amount=20&unit=lakh&years=15&city=Indore` (`amount=2000000` works too).
Questions come from the panel. It checks each step, moves focus to the first problem, and works without JavaScript as one page.

`Guilloche` belongs in the hero, the footer edge and offer coupons, nowhere else.
