import type { ReactNode } from 'react'
import type { HomeSection } from '@/lib/data'
import { Areas } from './Areas'
import { Blog } from './Blog'
import { Calculators } from './Calculators'
import { EnquiryPanel } from './EnquiryPanel'
import { Faqs } from './Faqs'
import { Hero } from './Hero'
import { Lenders } from './Lenders'
import { Offers } from './Offers'
import { Process } from './Process'
import { Products } from './Products'
import { Profiles } from './Profiles'
import { Testimonials } from './Testimonials'
import { TrustStats } from './TrustStats'
import { WhyUs } from './WhyUs'

/** One component for each block in src/blocks/home.ts. A component with nothing to show renders nothing. */
export function HomeSectionView({ section }: { section: HomeSection }): ReactNode {
  switch (section.blockType) {
    case 'hero': return <Hero section={section} />
    case 'trustStats': return <TrustStats section={section} />
    case 'products': return <Products section={section} />
    case 'profiles': return <Profiles section={section} />
    case 'offers': return <Offers section={section} />
    case 'process': return <Process section={section} />
    case 'calculators': return <Calculators section={section} />
    case 'whyUs': return <WhyUs section={section} />
    case 'lenders': return <Lenders section={section} />
    case 'testimonials': return <Testimonials section={section} />
    case 'faqs': return <Faqs section={section} />
    case 'blog': return <Blog section={section} />
    case 'areas': return <Areas section={section} />
    case 'ctaForm': return <EnquiryPanel heading={section.heading} body={section.body} />
  }
}
