import {
  BlockquoteFeature,
  BlocksFeature,
  BoldFeature,
  EXPERIMENTAL_TableFeature,
  FixedToolbarFeature,
  HeadingFeature,
  HorizontalRuleFeature,
  InlineToolbarFeature,
  ItalicFeature,
  LinkFeature,
  OrderedListFeature,
  ParagraphFeature,
  UnderlineFeature,
  UnorderedListFeature,
  UploadFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'
import type { Block } from 'payload'
import { link } from './validate'

const Callout: Block = {
  slug: 'callout',
  interfaceName: 'CalloutBlock',
  labels: { singular: 'Highlighted note', plural: 'Highlighted notes' },
  fields: [
    {
      name: 'tone',
      type: 'select',
      defaultValue: 'info',
      required: true,
      options: [
        { label: 'Information', value: 'info' },
        { label: 'Tip', value: 'tip' },
        { label: 'Warning', value: 'warning' },
      ],
    },
    { name: 'title', type: 'text' },
    { name: 'text', type: 'textarea', required: true },
  ],
}

const FaqBlock: Block = {
  slug: 'faqBlock',
  interfaceName: 'FaqInlineBlock',
  labels: { singular: 'Questions and answers', plural: 'Questions and answers' },
  fields: [
    { name: 'heading', type: 'text' },
    {
      name: 'items',
      label: 'Questions',
      type: 'array',
      minRows: 1,
      labels: { singular: 'Question', plural: 'Questions' },
      fields: [
        { name: 'q', label: 'Question', type: 'text', required: true },
        { name: 'a', label: 'Answer', type: 'textarea', required: true },
      ],
    },
  ],
}

const CtaBlock: Block = {
  slug: 'ctaBlock',
  interfaceName: 'CtaInlineBlock',
  labels: { singular: 'Call to action', plural: 'Calls to action' },
  fields: [
    { name: 'heading', type: 'text', required: true },
    { name: 'text', type: 'textarea' },
    { name: 'buttonLabel', type: 'text', required: true, defaultValue: 'Check eligibility' },
    { name: 'buttonUrl', type: 'text', required: true, defaultValue: '/apply', validate: link },
  ],
}

/** One editor for all long text, so articles, legal pages and loan pages behave the same. */
export const editor = lexicalEditor({
  features: [
    ParagraphFeature(),
    HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] }),
    BoldFeature(),
    ItalicFeature(),
    UnderlineFeature(),
    UnorderedListFeature(),
    OrderedListFeature(),
    LinkFeature({ enabledCollections: ['loan-products', 'posts', 'pages', 'cities'] }),
    BlockquoteFeature(),
    HorizontalRuleFeature(),
    EXPERIMENTAL_TableFeature(),
    UploadFeature({
      enabledCollections: ['media'],
      collections: { media: { fields: [{ name: 'caption', type: 'text' }] } },
    }),
    BlocksFeature({ blocks: [Callout, FaqBlock, CtaBlock] }),
    FixedToolbarFeature(),
    InlineToolbarFeature(),
  ],
})
