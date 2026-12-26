import { MetaDescriptionField, MetaImageField, MetaTitleField } from '@payloadcms/plugin-seo/fields'
import type { Field } from 'payload'

/** Search title, description and sharing image. Empty values fall back to the page's own text. */
export const seoField: Field = {
  name: 'meta',
  label: 'Google and sharing',
  type: 'group',
  admin: {
    description:
      'How this page appears in Google and when shared on WhatsApp. Leave empty to use the page title and summary.',
  },
  fields: [
    MetaTitleField({ hasGenerateFn: false, overrides: { localized: false } }),
    MetaDescriptionField({ hasGenerateFn: false, overrides: { localized: false } }),
    MetaImageField({ relationTo: 'media', overrides: { localized: false } }),
    {
      name: 'noIndex',
      label: 'Hide this page from Google',
      type: 'checkbox',
      defaultValue: false,
    },
  ],
}
