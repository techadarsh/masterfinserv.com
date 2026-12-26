# Master FinServe: architecture and build contract

Marketing + lead generation site for a pan-India loan facilitator (DSA, sole proprietorship, since 2016), with an admin panel the owner runs without a developer.

## Goals
- Turn visitors into enquiries: WhatsApp, call, enquiry form.
- Rank for loan searches: fast, server-rendered, honest, well-structured content.
- Everything the owner may want to change is editable in `/admin`.
- Mobile-first public site; tablet-friendly admin.

Not in v1: Hindi, WhatsApp Business API, personalised or ranked lender offers. Documents are collected only through staff-made links: see SECURE-DOCUMENTS.md.

## Stack
Next.js 16.5.3 (App Router), React 19.3.1, Payload 3.97.0 (every `@payloadcms/*` identical), Postgres 16, Tailwind 4.3.5, TypeScript 5.9.3, sharp 0.35.6, graphql ^16, pnpm 10, Node 22.23.5+ or 24. One app, one process. Exact pins, no `^`, for next/react/payload.

- Public routes are `force-dynamic`; data goes through `unstable_cache` with tags. The build therefore needs no database. All reads live in `src/lib/data/*`; pages never call Payload directly.
- `afterChange`/`afterDelete` hooks call `revalidateTag(tag, { expire: 0 })`, skipped when `req.context.disableRevalidate`.
- `postgresAdapter({ push: false, prodMigrations })`: migrations are committed and self-apply in production.
- `output: 'standalone'`. Media on local disk (`MEDIA_DIR`), or S3-compatible storage when `S3_BUCKET` is set.
- GraphQL is disabled. REST stays on for the admin UI; public access is closed wherever not needed.

## Directory map
```
src/access            role helpers
src/collections       one file per collection
src/globals           one file per global
src/blocks            home page section schemas
src/hooks             revalidate, lead hooks
src/lib/data          cached reads (the only place the site reads content)
src/lib/calculators   pure functions + tests
src/lib/seo           metadata + JSON-LD builders
src/lib/leads         validation, server action, WhatsApp message builder
src/components/ui     primitives   src/components/site  header, footer, sticky bar, enquiry form
src/components/sections  one per home block   src/components/admin  Payload custom components
src/app/(frontend)    public site   src/app/(payload)  admin
src/seed              seed runner + content/*.json
```

## Roles (enforced in access functions, never only by hiding UI)
| | admin | editor | staff |
|---|---|---|---|
| Users, roles | full | own profile | own profile |
| Content, offers, media | full | full | none |
| Site settings, enquiry form, calculators, SEO/tracking | full | read | none |
| Leads | full + delete + CSV export | none | read, update, create |

Only admins change `role`. The first user ever created becomes admin; in production only the seed can create it. Seed creates the admin from `ADMIN_EMAIL`/`ADMIN_PASSWORD` while there is none. Lockout: 5 attempts, 15 minutes. Local API calls made on behalf of a user pass `user` and `overrideAccess: false`.

## Content model
Collections (all publishable ones use drafts, `schedulePublish`, slug, `order`, SEO group):
- `users`: name, role, phone.
- `media`: alt (required), sizes thumb/card/hero. Images + PDF only; no SVG upload from the panel (stored XSS).
- `loan-products`: name, slug, icon (select key), shortDescription, intro (rich text), rateMin, rateMax, rateNote, ratesAsOf, amountMin/Max, tenureMinMonths/MaxMonths, typicalTime, eligibility[], documentsSalaried[], documentsSelfEmployed[], features[], feesNote, lenders (rel), faqs[] (q,a), relatedProducts, calculatorDefaults (amount, rate, months), featured, order.
- `lenders`: name, type (bank, nbfc, hfc, sfb), logo, website, showOnSite, order.
- `offers`: title, summary, terms (required), loanProduct, lender, badge, image, ctaLabel, startsAt, endsAt, pinned, order. Active = published, started, not ended. Expired offers vanish from the site by themselves; the admin list shows live / scheduled / expired.
- `posts`: title, slug, excerpt, cover, content (lexical: headings, table, image, callout, FAQ block, CTA block), category, tags, author, reviewer, publishedAt, lastReviewedAt, relatedProduct. `categories`.
- `team`: name, role, photo, bio, credentials, showOnAbout, isAuthor.
- `testimonials`: name, city, loanProduct, quote, photo, videoUrl, consentConfirmed (required true to publish). Never seeded with invented people.
- `faqs`: question, answer, group (general, process, fees, eligibility), showOnHome, order.
- `pages`: title, slug, content (lexical), lastUpdated. Legal pages live here.
- `cities`: name, slug, state, tier (1, 2, 3), localContent, faqs, hasPage. A city gets its own indexable page only when `hasPage` is on and local content is at least 1200 characters. Otherwise it is only named on `/locations`. No product x city matrix: Google treats it as doorway abuse.
- `redirects`: from, to (page on this site or https), permanent. Made automatically when a published article or loan type is renamed; applied only where nothing is published, via `redirectOrNotFound`.
- `leads`: see CRM.

Globals:
- `site-settings` tabs: business (name, legal type, owner, foundedYear, tagline), contact (phone, whatsapp, default message, email, address, mapsUrl, hours[], call hours note), social, stats[] (value, label), grievance officer (name, phone, email, ackHours, resolveDays), compliance (disclaimer, fraudWarning, `showCommissionDisclosure` default off, commissionDisclosure), announcement bar.
- `home-page`: `sections` blocks field, reorderable, each with `enabled`, heading and copy.
- `about-page`: story, photos, awards[], videos[].
- `navigation`: header links, footer columns.
- `enquiry-form`: steps[] > fields[] (key, label, type: text, phone, email, number, amount, select, radio, textarea; options, placeholder, help, required, width, `mapsTo` a lead field or none), consent text, optional marketing consent text, submit label, success title/message, autoReply text, notifyEmails[]. A phone field mapped to `phone` and a name field are mandatory; validate that on save.
- `calculators`: per calculator enabled flag, min/max/step/defaults for each input, FOIR %, disclaimer.
- `seo-settings`: default title template, description, OG image, targetKeywords[] (keyword, page, note; an internal planning list), GA4 id, Meta Pixel id, Search Console and Bing verification codes.
- `crm-settings`: lead sources[], WhatsApp reply templates[].

Links inside long texts go through `PageText`: a link to something unpublished shows as plain words, and a renamed page gives its new address. A general offer (no loan type) shows on a loan page only when that loan can be large enough for it: the floor is read from the title ("above ₹15 lakh") and compared with `amountMax`, or with the usual amount when no maximum is on record (`offerFits`).

Empty content hides its section. The site never shows "coming soon", placeholder people, fake reviews or lorem ipsum.

## Leads and mini CRM
`leads`: name, phone, email, city, loanProduct, amount, employmentType, monthlyIncome, message, answers (json for custom fields), stage (new, contacted, documents, submitted, approved, disbursed, closed), closedReason, priority, assignedTo, followUpAt, notes[] (text, author, at), activity[] (automatic, read only), disbursedAmount, disbursedOn, lender, source, pageUrl, utm{}, consent { text, marketing, at, withdrawnAt, ip }, ipHash.

- Views: kanban board and list toggle, dashboard (new today, follow-ups due, funnel, leads by loan type, last 30 days), lead page with one-tap Call and WhatsApp (templates).
- Submit flow: server action > honeypot, minimum fill time, validation from the live form schema, whitelist, rate limit through Postgres (10 per ipHash per 10 minutes, since mobile networks share IPs) > create lead with `overrideAccess: true` > email notification when SMTP is set (never blocks or fails the submit) > success screen with a prefilled WhatsApp button.
- Repeat phone within 7 days updates the open lead's activity rather than duplicating it.
- Leads untouched for 24 months are deleted by the cron (`src/lib/leads/retention.ts`), unless a follow-up date is still to come.
- Customers' documents (`src/lib/documents`, `/documents`, `/lender`) follow their own contract: [SECURE-DOCUMENTS.md](SECURE-DOCUMENTS.md).
- CSV export: admin only, enforced on the endpoint, cells that start with `= + - @` are escaped.
- The public enquiry form never asks for PAN, Aadhaar, OTP, card or bank details. Identity papers go only through a staff-made link (SECURE-DOCUMENTS.md).

## Routes
`/`, `/loans`, `/loans/[slug]`, `/offers`, `/lenders`, `/calculators`, `/calculators/emi`, `/calculators/eligibility`, `/calculators/balance-transfer`, `/blog`, `/blog/[slug]`, `/blog/category/[slug]`, `/locations`, `/locations/[slug]`, `/about`, `/contact`, `/apply`, `/grievance-redressal`, legal pages at `/privacy-policy`, `/terms-of-use`, `/disclaimer` via `/[slug]`, `sitemap.xml`, `robots.txt`, branded 404 and error pages.

## Compliance rules for every screen and string
- Say what we are: a loan facilitator (DSA), not a bank, NBFC or lender. Footer on every page.
- Any rate carries "Indicative, as of <date>. The lender decides the final rate and charges." next to it, same reading size as other small text.
- Consent boxes are unticked and separate (service vs marketing). Links to Privacy Policy and Terms sit beside them.
- Banned: guaranteed, 100% approval, instant, lowest, best rate, pre-approved, hurry, limited time, countdowns, no CIBIL check, RBI approved, 0% interest. No pop-ups.
- Fraud line: we never ask for OTP, PIN, password, card details or advance payment.
- Client facts allowed: since 2016, 50+ lenders, 2,000+ customers, 5,000+ loans arranged, Rs 200 crore+ arranged, no fee from customers, online process, helps after rejection or a low credit score (no promise of outcome).

## SEO
Per-page metadata, canonical, OG image; JSON-LD: Organization + WebSite (site), FinancialService (contact, only when an address is set), BreadcrumbList, Article. No self-review stars, no FAQPage reliance. Named author and reviewer on posts. Sitemap lists only indexable, published URLs. Core Web Vitals targets on mobile: LCP < 2.0 s, CLS < 0.05, JS as below. Analytics load only when an id is set and after the visitor accepts.

JavaScript budget: **our own code at most 20 kB gzip on any public page, 160 kB gzip in total.** The first target was 120 kB in total, which this stack cannot meet: React 19 and the Next 16 App Router runtime alone are 139 kB gzip (React DOM 74, router and server-component client 45, the rest 20) on an empty page. Measured in December 2026, gzip level 9: legal pages and guides 146 kB, enquiry pages 151, home 153, of which our code is 7 to 14 kB. Next also lists a 39 kB polyfill file with `noModule`; current browsers never download it. Going under 120 would mean leaving Next for the public site, or serving pages without React, and the paint times do not call for it.

## Design direction: "ink and security print"
The subject is a loan file: forms, cheques, passbooks, sanction letters. Banks draw trust with guilloche, the fine interlaced line pattern on cheques. That is the brand's signature.

- Colour: ink `#0B2A9B` (primary), deep `#071A5E` (headings, footer), wash `#E7EEFC` (cheque tint), paper `#FFFFFF`, text `#101B3B`, muted `#4A5678`, marigold `#F2A516` (offers only). WhatsApp green only on WhatsApp buttons, with contrast-safe `#0B7A43`. No gradients as decoration, no cream, no dark mode.
- Type: Anek Latin variable (Ek Type), self-hosted through `@fontsource-variable/anek-latin`; one family, using its width axis: display expanded 700 to 800, body normal 400, numbers tabular. It has a matching Devanagari for later. Body 17px on mobile, inputs at least 16px.
- Signature: a generated SVG guilloche (one shared component) used in the hero, footer edge and offer coupons. Nowhere else.
- Hero: the enquiry itself, as a sentence filled in like a bank form: "I need a [business loan] of [₹10 lakh] for [4 years]". It shows the estimated EMI live and starts the form with those values. No stock-photo hero.
- Shape: left aligned; radius 4px on fields and buttons, 10px on panels; ruled lines (as in a passbook) for rates, documents and tables rather than cards of cards. Sections differ in structure, not just content.
- Inside pages: every list, tool and service page opens with `PageHead` (wash band, breadcrumbs, h1, one short answer). Pages for reading (guides, legal) stay plain white. A list ends without a rule when its section already has one.
- Motion: one page-load draw of the guilloche; otherwise motion only answers a user action. Respect reduced motion.
- Avoid: uppercase tracked eyebrows, one coloured word in a heading, identical icon-card grids, arrows in button text, middle-dot meta strings, numbered markers except the real 4-step process.
- Mobile: sticky bottom bar with Call, WhatsApp, Check eligibility; hides while a form field has focus. Targets at least 44px. Zoom stays enabled.
- Copy: sentence case, plain English for Indian readers, lakh/crore formatting, buttons say what happens.

## Quality gates
`pnpm typecheck`, `pnpm lint`, `pnpm test` (vitest), `pnpm test:e2e` (Playwright, mobile + desktop), `pnpm build` without a database. WCAG 2.2 AA. No horizontal scroll at 360px.
