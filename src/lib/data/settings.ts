import 'server-only'
import { SITE_CONTEXT } from '@/access/roles'
import { isLinkable } from '@/lib/calculators/enabled'
import type { EnquiryField, EnquiryStep, FieldType, LeadTarget } from '@/lib/leads/schema'
import type {
  AboutPage,
  Calculator,
  EnquiryForm,
  HomePage,
  LoanProduct,
  Media,
  Navigation,
  SeoSetting,
  SiteSetting,
} from '@/payload-types'
import { asSite, cached, payloadClient, related, relatedList } from './core'

export type SiteSettings = Omit<SiteSetting, 'business'> & {
  business: Omit<SiteSetting['business'], 'logo'> & { logo: Media | null }
}

export const getSettings = cached('site-settings', ['site-settings', 'media'], async (): Promise<SiteSettings> => {
  const doc = await (await payloadClient()).findGlobal({ slug: 'site-settings', ...asSite() })
  return { ...doc, business: { ...doc.business, logo: related(doc.business?.logo) } }
})

export type NavLink = { label: string; href: string }
export type SiteNavigation = { headerLinks: NavLink[]; footerColumns: { heading: string; links: NavLink[] }[] }

/** Links to a calculator that is switched off are left out, so no menu leads to a missing page. */
export const getNavigation = cached('navigation', ['navigation', 'calculators'], async (): Promise<SiteNavigation> => {
  const payload = await payloadClient()
  const [doc, calc] = await Promise.all([
    payload.findGlobal({ slug: 'navigation', ...asSite() }) as Promise<Navigation>,
    payload.findGlobal({ slug: 'calculators', ...asSite() }),
  ])
  const pick = (links: NavLink[]): NavLink[] =>
    links.filter((l) => isLinkable(l.href, calc)).map((l) => ({ label: l.label, href: l.href }))
  return {
    headerLinks: pick(doc.headerLinks ?? []),
    footerColumns: (doc.footerColumns ?? []).map((c) => ({ heading: c.heading, links: pick(c.links ?? []) })),
  }
})

export type HomeSection = NonNullable<HomePage['sections']>[number]
export type HomeBlockType = HomeSection['blockType']
export type HomeSectionOf<T extends HomeBlockType> = Extract<HomeSection, { blockType: T }>
export type HomeContent = { sections: HomeSection[]; meta: HomePage['meta'] }

/** Enabled sections in the owner's order. Relations inside keep only published loan types. */
export const getHome = cached('home-page', ['home-page', 'loan-products', 'media'], async (): Promise<HomeContent> => {
  const doc = await (await payloadClient()).findGlobal({ slug: 'home-page', ...asSite() })
  const sections = (doc.sections ?? [])
    .filter((s) => s.enabled !== false)
    .map((s): HomeSection => {
      if (s.blockType === 'products') return { ...s, products: relatedList<LoanProduct>(s.products) }
      if (s.blockType === 'profiles')
        return { ...s, items: (s.items ?? []).map((i) => ({ ...i, products: relatedList<LoanProduct>(i.products) })) }
      return s
    })
  return { sections, meta: doc.meta }
})

export type AboutContent = Omit<AboutPage, 'photos' | 'awards' | 'videos'> & {
  photos: { image: Media; caption?: string | null }[]
  awards: { title: string; issuer?: string | null; year?: number | null; image: Media | null }[]
  videos: { title: string; url: string }[]
}

export const getAbout = cached('about-page', ['about-page', 'media'], async (): Promise<AboutContent> => {
  const doc = await (await payloadClient()).findGlobal({ slug: 'about-page', ...asSite() })
  return {
    ...doc,
    photos: (doc.photos ?? []).flatMap((p) => {
      const image = related<Media>(p.image)
      return image ? [{ image, caption: p.caption }] : []
    }),
    awards: (doc.awards ?? []).map((a) => ({ ...a, image: related<Media>(a.image) })),
    videos: doc.videos ?? [],
  }
})

export const getCalculators = cached(
  'calculators',
  ['calculators'],
  async (): Promise<Calculator> => (await payloadClient()).findGlobal({ slug: 'calculators', ...asSite() }),
)

export type SeoDefaults = Omit<SeoSetting, 'targetKeywords' | 'ogImage'> & { ogImage: Media | null }

/** Without the private keyword plan. */
export const getSeo = cached('seo-settings', ['seo-settings', 'media'], async (): Promise<SeoDefaults> => {
  const { targetKeywords: _private, ...doc } = await (
    await payloadClient()
  ).findGlobal({ slug: 'seo-settings', ...asSite() })
  return { ...doc, ogImage: related<Media>(doc.ogImage) }
})

export type PublicEnquiryForm = {
  steps: EnquiryStep[]
  consentText: string
  marketingConsentText: string | null
  submitLabel: string
  successTitle: string
  successMessage: string | null
}

const FALLBACK_STEPS: EnquiryStep[] = [
  {
    fields: [
      { key: 'name', label: 'Full name', type: 'text', options: [], required: true, width: 'full', mapsTo: 'name' },
      { key: 'phone', label: 'Mobile number', type: 'phone', options: [], required: true, width: 'full', mapsTo: 'phone' },
    ],
  },
]

type RawField = NonNullable<NonNullable<EnquiryForm['steps']>[number]['fields']>[number]

const toField = (f: RawField, loans: EnquiryField['options']): EnquiryField => {
  const own = (f.options ?? []).map((o) => ({ label: o.label, value: o.value || o.label }))
  // Loan types come from the published list, so an unpublished one can never be chosen.
  const options =
    f.mapsTo === 'loanProduct'
      ? own.length
        ? own.filter((o) => loans.some((l) => l.value === o.value))
        : loans
      : own
  return {
    key: f.key,
    label: f.label,
    type: f.type as FieldType,
    options,
    placeholder: f.placeholder ?? undefined,
    help: f.help ?? undefined,
    required: f.required === true,
    width: f.width === 'half' ? 'half' : 'full',
    mapsTo: (f.mapsTo ?? 'none') as LeadTarget,
  }
}

/** The live form as the page needs it. Notification addresses and the reply text never leave the server. */
export const getEnquiryForm = cached(
  'enquiry-form',
  ['enquiry-form', 'loan-products'],
  async (): Promise<PublicEnquiryForm> => {
    const payload = await payloadClient()
    const [doc, products] = await Promise.all([
      payload.findGlobal({ slug: 'enquiry-form', ...asSite() }),
      payload.find({
        collection: 'loan-products',
        overrideAccess: false,
        context: { ...SITE_CONTEXT },
        depth: 0,
        sort: 'order',
        pagination: false,
        select: { name: true, slug: true },
      }),
    ])
    const loans = products.docs.map((p) => ({ label: p.name, value: p.slug ?? '' })).filter((o) => o.value)
    const steps = (doc.steps ?? []).map((s): EnquiryStep => ({
      title: s.title ?? undefined,
      description: s.description ?? undefined,
      fields: (s.fields ?? [])
        .map((f) => toField(f, loans))
        // A list with nothing in it cannot be answered.
        .filter((f) => (f.type !== 'select' && f.type !== 'radio') || f.options.length > 0),
    }))
    return {
      steps: steps.some((s) => s.fields.length) ? steps : FALLBACK_STEPS,
      consentText: doc.consentText,
      marketingConsentText: doc.marketingConsentText || null,
      submitLabel: doc.submitLabel || 'Send enquiry',
      successTitle: doc.successTitle || 'We have your enquiry',
      successMessage: doc.successMessage || null,
    }
  },
)
