import type { Block, Field } from 'payload'
import { link } from '@/fields/validate'

/** Every home page section can be switched off, moved and reworded. */
const section = (
  slug: string,
  label: string,
  interfaceName: string,
  help: string,
  fields: Field[] = [],
): Block => ({
  slug,
  interfaceName,
  labels: { singular: label, plural: label },
  fields: [
    {
      name: 'enabled',
      label: 'Show this section',
      type: 'checkbox',
      defaultValue: true,
      admin: { description: help },
    },
    { name: 'heading', type: 'text', maxLength: 120 },
    { name: 'body', label: 'Text under the heading', type: 'textarea', maxLength: 600 },
    ...fields,
  ],
})

const button: Field = {
  type: 'row',
  fields: [
    { name: 'linkLabel', label: 'Button text', type: 'text', maxLength: 40 },
    { name: 'href', label: 'Button link', type: 'text', validate: link },
  ],
}

const titleAndText: Field[] = [
  { name: 'title', type: 'text', required: true, maxLength: 80 },
  { name: 'text', type: 'textarea', maxLength: 400 },
]

export const homeBlocks: Block[] = [
  section('hero', 'Top of the page', 'HeroSection', 'The first thing visitors see, with the "I need a loan of..." form.', [
    {
      name: 'sentence',
      label: 'Fill-in sentence',
      type: 'text',
      maxLength: 160,
      defaultValue: 'I need a [loan] of [amount] for [years]',
      admin: { description: 'Keep the three words in square brackets; they become the boxes to fill in.' },
      validate: (value: unknown) =>
        !value ||
        ['[loan]', '[amount]', '[years]'].every((word) => String(value).includes(word)) ||
        'Keep [loan], [amount] and [years] in the sentence.',
    },
    {
      type: 'row',
      fields: [
        { name: 'ctaLabel', label: 'Main button', type: 'text', maxLength: 40, defaultValue: 'Check eligibility' },
        { name: 'secondaryCtaLabel', label: 'WhatsApp button', type: 'text', maxLength: 40 },
      ],
    },
    { name: 'note', label: 'Small text under the form', type: 'text', maxLength: 200 },
  ]),
  section('trustStats', 'Numbers', 'TrustStatsSection', 'Shows the numbers from Settings > Business details.'),
  section('products', 'Loan types', 'ProductsSection', 'Shows loan types marked "Show on the home page", unless you pick some here.', [
    { name: 'products', label: 'Pick loan types (optional)', type: 'relationship', relationTo: 'loan-products', hasMany: true },
    button,
  ]),
  section('profiles', 'Who we help', 'ProfilesSection', 'Salaried people, business owners, doctors and so on.', [
    {
      name: 'items',
      label: 'Groups of customers',
      type: 'array',
      labels: { singular: 'Group', plural: 'Groups' },
      fields: [
        ...titleAndText,
        { name: 'products', label: 'Suitable loan types', type: 'relationship', relationTo: 'loan-products', hasMany: true },
        button,
      ],
    },
  ]),
  section('offers', 'Offers', 'OffersSection', 'Shows live offers. Hidden when there are none.', [button]),
  section('process', 'How it works', 'ProcessSection', 'The steps from enquiry to money in the bank.', [
    { name: 'steps', type: 'array', labels: { singular: 'Step', plural: 'Steps' }, fields: titleAndText },
  ]),
  section('calculators', 'Calculators', 'CalculatorsSection', 'Limits and starting values are in Settings > Calculators.', [button]),
  section('whyUs', 'Why choose us', 'WhyUsSection', 'Short, true reasons. No promises of approval.', [
    { name: 'points', type: 'array', labels: { singular: 'Reason', plural: 'Reasons' }, fields: titleAndText },
  ]),
  section('lenders', 'Lenders', 'LendersSection', 'Shows lenders marked "Show on the website".', [button]),
  section('testimonials', 'Customer reviews', 'TestimonialsSection', 'Hidden until a real review is published.'),
  section('faqs', 'Common questions', 'FaqsSection', 'Shows questions marked "Show on the home page".', [button]),
  section('blog', 'Articles', 'BlogSection', 'Shows the newest articles. Hidden when there are none.', [
    { name: 'count', label: 'How many articles', type: 'number', min: 1, max: 9, defaultValue: 3 },
    button,
  ]),
  section('areas', 'Cities we serve', 'AreasSection', 'Shows the published cities.', [button]),
  section('ctaForm', 'Enquiry form', 'CtaFormSection', 'The questions are in Settings > Enquiry form.'),
]
