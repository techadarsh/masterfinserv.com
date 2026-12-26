import { APIError, type Field, type GlobalConfig } from 'payload'
import { anyRole, has, hiddenUnless, isAdmin, readSettings } from '@/access/roles'
import { link, notBelow, phoneNumber, webAddress } from '@/fields/validate'
import { revalidateGlobal } from '@/hooks/revalidate'
import { checkEnquirySteps, type LooseStep } from '@/lib/leads/schema'

const settings = {
  access: { read: readSettings, readVersions: anyRole('admin', 'editor'), update: isAdmin },
  hooks: { afterChange: [revalidateGlobal] },
} satisfies Partial<GlobalConfig>

const admin = { group: 'Settings', hidden: hiddenUnless('admin', 'editor') }

const ONLY_TEAM = ({ req }: { req: { user?: unknown } }) => has(req.user, 'admin', 'editor')

export const SiteSettings: GlobalConfig = {
  ...settings,
  slug: 'site-settings',
  label: 'Business details',
  admin: { ...admin, description: 'Phone, address, numbers and legal text used across the whole website.' },
  versions: { max: 20 },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          name: 'business',
          label: 'Business',
          fields: [
            { name: 'name', label: 'Business name', type: 'text', required: true, defaultValue: 'Master FinServ' },
            { name: 'legalType', label: 'Type of business', type: 'text', defaultValue: 'Sole proprietorship' },
            { name: 'owner', label: 'Owner (proprietor)', type: 'text' },
            { name: 'foundedYear', type: 'number', min: 1950, max: 2100, admin: { step: 1 } },
            { name: 'tagline', type: 'text', maxLength: 160 },
            { name: 'logo', type: 'upload', relationTo: 'media' },
          ],
        },
        {
          name: 'contact',
          label: 'Contact',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'phone', label: 'Phone for calls', type: 'text', validate: phoneNumber },
                { name: 'whatsapp', label: 'WhatsApp number', type: 'text', validate: phoneNumber },
              ],
            },
            {
              name: 'defaultMessage',
              label: 'First WhatsApp message',
              type: 'textarea',
              maxLength: 300,
              admin: { description: 'Already typed for the visitor when they tap WhatsApp.' },
            },
            { name: 'email', type: 'email' },
            { name: 'address', type: 'textarea' },
            { name: 'mapsUrl', label: 'Google Maps link', type: 'text', validate: webAddress },
            {
              name: 'hours',
              label: 'Opening hours',
              type: 'array',
              labels: { singular: 'Line', plural: 'Lines' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'days', type: 'text', required: true, admin: { placeholder: 'Monday to Saturday' } },
                    { name: 'time', type: 'text', required: true, admin: { placeholder: '10 am to 7 pm' } },
                  ],
                },
              ],
            },
            { name: 'callHoursNote', label: 'Note about calling hours', type: 'text' },
          ],
        },
        {
          name: 'social',
          label: 'Social media',
          fields: (['facebook', 'instagram', 'linkedin', 'youtube', 'x', 'googleBusiness'] as const).map((name) => ({
            name,
            label: { googleBusiness: 'Google Business Profile', x: 'X (Twitter)', linkedin: 'LinkedIn', youtube: 'YouTube', facebook: 'Facebook', instagram: 'Instagram' }[name],
            type: 'text' as const,
            validate: webAddress,
          })),
        },
        {
          label: 'Numbers',
          description: 'Only numbers you can prove, for example "50+" and "lenders".',
          fields: [
            {
              name: 'stats',
              label: 'Numbers',
              type: 'array',
              maxRows: 6,
              labels: { singular: 'Number', plural: 'Numbers' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'value', type: 'text', required: true, maxLength: 20 },
                    { name: 'label', type: 'text', required: true, maxLength: 60 },
                  ],
                },
              ],
            },
          ],
        },
        {
          name: 'grievance',
          label: 'Complaints officer',
          description: 'The law asks you to name a person who handles complaints.',
          fields: [
            { name: 'name', type: 'text' },
            { name: 'phone', type: 'text', validate: phoneNumber },
            { name: 'email', type: 'email' },
            {
              type: 'row',
              fields: [
                { name: 'ackHours', label: 'Reply within (hours)', type: 'number', min: 1, defaultValue: 48 },
                { name: 'resolveDays', label: 'Settle within (days)', type: 'number', min: 1, max: 30, defaultValue: 15 },
              ],
            },
          ],
        },
        {
          name: 'compliance',
          label: 'Legal text',
          fields: [
            { name: 'disclaimer', label: 'Disclaimer (bottom of every page)', type: 'textarea' },
            { name: 'fraudWarning', label: 'Fraud warning', type: 'textarea' },
            {
              name: 'showCommissionDisclosure',
              label: 'Tell visitors that lenders may pay us a commission',
              type: 'checkbox',
              defaultValue: false,
            },
            {
              name: 'commissionDisclosure',
              label: 'Commission text',
              type: 'textarea',
              admin: { condition: (_, sibling) => sibling?.showCommissionDisclosure === true },
            },
          ],
        },
        {
          name: 'announcement',
          label: 'Announcement bar',
          fields: [
            { name: 'enabled', label: 'Show the bar at the top of the website', type: 'checkbox', defaultValue: false },
            { name: 'text', type: 'text', maxLength: 160 },
            { name: 'link', label: 'Link (optional)', type: 'text', validate: link },
          ],
        },
      ],
    },
  ],
}

const FIELD_TYPE_OPTIONS = [
  { label: 'Short text', value: 'text' },
  { label: 'Phone', value: 'phone' },
  { label: 'Email', value: 'email' },
  { label: 'Number', value: 'number' },
  { label: 'Rupee amount', value: 'amount' },
  { label: 'List to pick from', value: 'select' },
  { label: 'Buttons to pick from', value: 'radio' },
  { label: 'Long text', value: 'textarea' },
]

export const EnquiryForm: GlobalConfig = {
  ...settings,
  slug: 'enquiry-form',
  label: 'Enquiry form',
  admin: {
    ...admin,
    description:
      'The questions visitors answer. Fewer questions bring more enquiries. Name and Phone must stay. Never ask for PAN, Aadhaar, OTP, card or bank details.',
  },
  hooks: {
    ...settings.hooks,
    beforeChange: [
      ({ data, originalDoc }) => {
        const problem = checkEnquirySteps((data.steps ?? originalDoc?.steps) as LooseStep[])
        if (problem !== true) throw new APIError(problem, 400, null, true)
        return data
      },
    ],
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Questions',
          fields: [
            {
              name: 'steps',
              type: 'array',
              minRows: 1,
              labels: { singular: 'Step', plural: 'Steps' },
              fields: [
                { name: 'title', type: 'text', maxLength: 80 },
                { name: 'description', type: 'text', maxLength: 200 },
                {
                  name: 'fields',
                  label: 'Questions',
                  type: 'array',
                  minRows: 1,
                  labels: { singular: 'Question', plural: 'Questions' },
                  admin: { initCollapsed: true },
                  fields: [
                    {
                      type: 'row',
                      fields: [
                        { name: 'label', label: 'Question', type: 'text', required: true, maxLength: 120 },
                        { name: 'type', type: 'select', required: true, defaultValue: 'text', options: FIELD_TYPE_OPTIONS },
                      ],
                    },
                    {
                      type: 'row',
                      fields: [
                        {
                          name: 'key',
                          label: 'Internal name',
                          type: 'text',
                          required: true,
                          maxLength: 40,
                          admin: { description: 'One word, small letters, for example "city". Do not change it later.' },
                        },
                        {
                          name: 'mapsTo',
                          label: 'Save answer in lead field',
                          type: 'select',
                          required: true,
                          defaultValue: 'none',
                          options: [
                            { label: 'Other answers', value: 'none' },
                            { label: 'Name', value: 'name' },
                            { label: 'Phone', value: 'phone' },
                            { label: 'Email', value: 'email' },
                            { label: 'City', value: 'city' },
                            { label: 'Loan type', value: 'loanProduct' },
                            { label: 'Loan amount', value: 'amount' },
                            { label: 'Type of work', value: 'employmentType' },
                            { label: 'Monthly income', value: 'monthlyIncome' },
                            { label: 'Message', value: 'message' },
                          ],
                        },
                      ],
                    },
                    {
                      name: 'options',
                      label: 'Choices',
                      type: 'array',
                      labels: { singular: 'Choice', plural: 'Choices' },
                      admin: {
                        description: 'For the loan type question, leave this empty to list all published loan types.',
                        condition: (_, sibling) => sibling?.type === 'select' || sibling?.type === 'radio',
                      },
                      fields: [
                        {
                          type: 'row',
                          fields: [
                            { name: 'label', type: 'text', required: true, maxLength: 100 },
                            { name: 'value', label: 'Saved as (optional)', type: 'text', maxLength: 100 },
                          ],
                        },
                      ],
                    },
                    {
                      type: 'row',
                      fields: [
                        { name: 'placeholder', label: 'Example inside the box', type: 'text', maxLength: 100 },
                        { name: 'help', label: 'Help text', type: 'text', maxLength: 200 },
                      ],
                    },
                    {
                      type: 'row',
                      fields: [
                        { name: 'required', label: 'Must be answered', type: 'checkbox', defaultValue: false },
                        {
                          name: 'width',
                          type: 'select',
                          defaultValue: 'full',
                          options: [
                            { label: 'Full width', value: 'full' },
                            { label: 'Half width', value: 'half' },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Consent',
          description: 'Boxes start empty; the visitor must tick them. The exact text is saved with every lead as proof.',
          fields: [
            {
              name: 'consentText',
              label: 'Permission to contact (must be ticked)',
              type: 'textarea',
              required: true,
              defaultValue:
                'I am 18 or older. I agree that Master FinServ may collect the details in this form, contact me by phone, SMS, WhatsApp and email about this loan enquiry, and share them with lenders on its partner list to check eligibility. I have read the Privacy Policy and Terms. I can withdraw consent at any time.',
            },
            {
              name: 'marketingConsentText',
              label: 'Permission to send offers (optional tick)',
              type: 'textarea',
              admin: { description: 'Leave empty to remove this box.' },
            },
          ],
        },
        {
          label: 'After sending',
          fields: [
            { name: 'submitLabel', label: 'Button text', type: 'text', required: true, defaultValue: 'Send enquiry', maxLength: 40 },
            { name: 'successTitle', type: 'text', required: true, defaultValue: 'We have your enquiry', maxLength: 100 },
            { name: 'successMessage', type: 'textarea', defaultValue: 'We will call you during office hours.' },
            {
              name: 'autoReply',
              label: 'Email reply to the visitor',
              type: 'textarea',
              access: { read: ONLY_TEAM },
              admin: { description: 'Sent only when they gave an email address and email sending is set up. Leave empty for no reply.' },
            },
            {
              name: 'notifyEmails',
              label: 'Send new enquiries to',
              type: 'array',
              labels: { singular: 'Email address', plural: 'Email addresses' },
              access: { read: ONLY_TEAM },
              fields: [{ name: 'email', type: 'email', required: true }],
            },
          ],
        },
      ],
    },
  ],
}

const range = (name: string, label: string, [min, max, step, value]: [number, number, number, number]): Field => ({
  name,
  label,
  type: 'group',
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'min', label: 'Lowest', type: 'number', required: true, min: 0, defaultValue: min },
        {
          name: 'max',
          label: 'Highest',
          type: 'number',
          required: true,
          min: 0,
          defaultValue: max,
          validate: notBelow('min', 'This must be higher than the lowest value.'),
        },
        { name: 'step', type: 'number', required: true, min: 0.01, defaultValue: step },
        {
          name: 'default',
          label: 'Starts at',
          type: 'number',
          required: true,
          min: 0,
          defaultValue: value,
          validate: (v: unknown, { siblingData }: { siblingData: unknown }) => {
            const { min: low, max: high } = siblingData as { min?: number; max?: number }
            return (typeof v === 'number' && v >= (low ?? 0) && v <= (high ?? Infinity)) || 'This must be between the lowest and highest values.'
          },
        },
      ],
    },
  ],
})

const enabled: Field = { name: 'enabled', label: 'Show this calculator', type: 'checkbox', defaultValue: true }

const note = (defaultValue: string): Field => ({
  name: 'disclaimer',
  label: 'Note under the result',
  type: 'textarea',
  required: true,
  defaultValue,
})

export const Calculators: GlobalConfig = {
  ...settings,
  slug: 'calculators',
  label: 'Calculators',
  admin: { ...admin, description: 'Limits and starting values. Rates are % a year, periods are in months.' },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          name: 'emi',
          label: 'EMI',
          fields: [
            enabled,
            range('amount', 'Loan amount (₹)', [1_00_000, 15_00_00_000, 10_000, 5_00_000]),
            range('rate', 'Rate (% a year)', [7, 36, 0.05, 9.99]),
            range('months', 'Period (months)', [6, 360, 6, 48]),
            note('An estimate, not an offer. The lender decides the final rate, charges and EMI.'),
          ],
        },
        {
          name: 'eligibility',
          label: 'Eligibility',
          fields: [
            enabled,
            range('income', 'Monthly income (₹)', [15_000, 10_00_000, 1_000, 50_000]),
            range('existingEmi', 'Current EMIs (₹ a month)', [0, 5_00_000, 500, 0]),
            range('rate', 'Rate (% a year)', [7, 30, 0.05, 9.99]),
            range('months', 'Period (months)', [12, 360, 6, 60]),
            range('foirPercent', 'Share of income allowed for all EMIs (%)', [40, 65, 5, 50]),
            range('propertyValue', 'Property value (₹), for a loan against property', [10_00_000, 10_00_00_000, 1_00_000, 50_00_000]),
            range('ltvPercent', 'Share of property value lent (%)', [30, 75, 5, 60]),
            range('age', 'Age', [21, 70, 1, 35]),
            {
              type: 'row',
              fields: [
                { name: 'retirementAgeSalaried', label: 'Loan must end by age: salaried', type: 'number', min: 50, max: 80, defaultValue: 60 },
                { name: 'maxAgeSelfEmployed', label: 'Loan must end by age: self-employed', type: 'number', min: 50, max: 85, defaultValue: 65 },
              ],
            },
            note('A rough estimate, not an approval or an offer. Lenders also check credit history, work and other loans.'),
          ],
        },
        {
          name: 'balanceTransfer',
          label: 'Balance transfer',
          fields: [
            enabled,
            range('amount', 'Original loan (₹)', [1_00_000, 15_00_00_000, 10_000, 8_00_000]),
            range('currentRate', 'Current rate (% a year)', [7, 36, 0.05, 16]),
            range('months', 'Original period (months)', [12, 360, 6, 60]),
            range('emisPaid', 'EMIs already paid', [1, 300, 1, 12]),
            range('newRate', 'New rate (% a year)', [7, 30, 0.05, 12]),
            range('newMonths', 'New period (months)', [6, 360, 6, 48]),
            range('processingFeePercent', 'Processing fee of the new lender (%)', [0, 5, 0.05, 1]),
            range('foreclosurePercent', 'Closing charge of the old lender (%)', [0, 6, 0.1, 3]),
            range('otherCosts', 'Other costs (₹)', [0, 5_00_000, 500, 0]),
            { name: 'gstPercent', label: 'GST on fees (%)', type: 'number', required: true, min: 0, max: 40, defaultValue: 18 },
            note('An estimate. Actual closure amounts depend on dates, your agreement and lender charges.'),
          ],
        },
      ],
    },
  ],
}

/** Listing pages that have no document of their own to hold SEO text. */
export const SEO_PAGES = [
  '/loans', '/offers', '/lenders', '/calculators', '/calculators/emi', '/calculators/eligibility',
  '/calculators/balance-transfer', '/blog', '/locations', '/contact', '/apply', '/grievance-redressal',
]

const code = (name: string, label: string, pattern: RegExp, example: string): Field => ({
  name,
  label,
  type: 'text',
  admin: { description: `For example ${example}. Leave empty to switch off.` },
  // These values are written into scripts and tags, so only the real format is accepted.
  validate: (value: unknown) => !value || (typeof value === 'string' && pattern.test(value)) || `This does not look right. Example: ${example}`,
})

export const SeoSettings: GlobalConfig = {
  ...settings,
  slug: 'seo-settings',
  label: 'Google and tracking',
  admin,
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Search defaults',
          fields: [
            {
              name: 'titleTemplate',
              type: 'text',
              defaultValue: '%s | Master FinServ',
              admin: { description: '%s is replaced by the page title.' },
              validate: (value: unknown) => !value || String(value).includes('%s') || 'Keep %s where the page title should go.',
            },
            { name: 'defaultTitle', label: 'Home page title', type: 'text', maxLength: 70 },
            { name: 'defaultDescription', type: 'textarea', maxLength: 200 },
            { name: 'ogImage', label: 'Default sharing picture', type: 'upload', relationTo: 'media' },
            {
              name: 'pages',
              label: 'Titles of list pages',
              type: 'array',
              labels: { singular: 'Page', plural: 'Pages' },
              admin: { initCollapsed: true },
              fields: [
                { name: 'path', label: 'Page', type: 'select', required: true, options: SEO_PAGES.map((p) => ({ label: p, value: p })) },
                { name: 'title', type: 'text', maxLength: 70 },
                { name: 'description', type: 'textarea', maxLength: 200 },
              ],
            },
          ],
        },
        {
          label: 'Keyword plan',
          description: 'Your own list of searches to aim for. Visitors never see it.',
          fields: [
            {
              name: 'targetKeywords',
              type: 'array',
              labels: { singular: 'Keyword', plural: 'Keywords' },
              access: { read: ONLY_TEAM },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'keyword', type: 'text', required: true },
                    { name: 'page', type: 'text' },
                    { name: 'note', type: 'text' },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Tracking and verification',
          description: 'Tracking starts only after a visitor accepts it.',
          fields: [
            code('ga4Id', 'Google Analytics ID', /^G-[A-Z0-9]{4,16}$/, 'G-AB12CD34EF'),
            code('metaPixelId', 'Meta Pixel ID', /^\d{6,20}$/, '123456789012345'),
            code('googleVerification', 'Google Search Console code', /^[\w-]{10,100}$/, 'abc123DEF456ghi789'),
            code('bingVerification', 'Bing Webmaster code', /^[A-Za-z0-9]{10,64}$/, '0123456789ABCDEF0123456789ABCDEF'),
          ],
        },
      ],
    },
  ],
}

export const CrmSettings: GlobalConfig = {
  slug: 'crm-settings',
  label: 'Lead desk settings',
  access: { read: anyRole('admin', 'staff'), update: isAdmin, readVersions: isAdmin },
  hooks: { afterChange: [revalidateGlobal] },
  admin: { group: 'Settings', hidden: hiddenUnless('admin') },
  fields: [
    {
      name: 'leadSources',
      label: 'Where leads come from',
      type: 'array',
      labels: { singular: 'Source', plural: 'Sources' },
      admin: { description: 'For example Walk-in, Referral, Google Ads. Leads from this website are marked "Website".' },
      fields: [{ name: 'label', type: 'text', required: true, maxLength: 60 }],
    },
    {
      name: 'whatsappTemplates',
      label: 'Ready WhatsApp replies',
      type: 'array',
      labels: { singular: 'Reply', plural: 'Replies' },
      admin: { description: 'You can use {name}, {loan} and {amount}; they are filled from the lead.' },
      fields: [
        { name: 'name', type: 'text', required: true, maxLength: 60 },
        { name: 'message', type: 'textarea', required: true, maxLength: 1000 },
      ],
    },
  ],
}
