import config from '@payload-config'
import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import type { Field } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'
import { editor } from '@/fields/editor'
import { homeBlocks } from '@/blocks/home'
import { convertFields, type ConvertContext, type Json } from './convert'

let editorConfig: Awaited<ReturnType<typeof editorConfigFactory.fromEditor>>
beforeAll(async () => {
  editorConfig = await editorConfigFactory.fromEditor({ config: await config, editor })
})

const setup = () => {
  const warnings: string[] = []
  const missing: string[] = []
  const ctx: ConvertContext = {
    resolve: async (_, slug) => ({ sbi: 1, 'home-loan': 2 })[slug] ?? null,
    markdown: (markdown) => convertMarkdownToLexical({ editorConfig, markdown }),
    warn: (m) => warnings.push(m),
    missing: (path, collection, slug) => missing.push(`${path} ${collection}/${slug}`),
  }
  return { ctx, warnings, missing }
}

const fields: Field[] = [
  { type: 'tabs', tabs: [{ label: 'A', fields: [{ type: 'row', fields: [{ name: 'title', type: 'text' }] }] }, { name: 'contact', fields: [{ name: 'phone', type: 'text' }] }] },
  { name: 'tags', type: 'text', hasMany: true },
  { name: 'tier', type: 'select', options: ['1', '2'] },
  { name: 'lender', type: 'relationship', relationTo: 'lenders' },
  { name: 'lenders', type: 'relationship', relationTo: 'lenders', hasMany: true },
  { name: 'emails', type: 'array', fields: [{ name: 'email', type: 'email' }] },
  { name: 'body', type: 'richText' },
  { name: 'sections', type: 'blocks', blocks: homeBlocks },
]

describe('seed conversion', () => {
  it('finds fields inside tabs and rows, and follows slugs', async () => {
    const { ctx, warnings, missing } = setup()
    const out = await convertFields(
      fields,
      { title: 'T', contact: { phone: '1' }, tags: 'one', tier: 1, lender: 'nope', lenders: ['sbi', 'gone'], emails: ['a@b.in'], extra: 1 },
      ctx,
    )
    expect(out).toEqual({
      title: 'T', contact: { phone: '1' }, tags: ['one'], tier: '1', lender: null, lenders: [1], emails: [{ email: 'a@b.in' }],
    })
    expect(warnings).toEqual(['extra: no such field, ignored'])
    expect(missing.sort()).toEqual(['lender lenders/nope', 'lenders lenders/gone'])
  })

  it('turns Markdown headings, lists, links and tables into editor content', async () => {
    const { ctx } = setup()
    const { body } = await convertFields(
      fields,
      { body: '## Head\n\nSee [loans](/loans).\n\n- a\n- b\n\n1. c\n\n| A | B |\n|---|---|\n| 1 | 2 |' },
      ctx,
    )
    const types = new Set<string>()
    const walk = (node: Json) => {
      types.add(String(node.type))
      for (const child of (node.children as Json[]) ?? []) walk(child)
    }
    walk((body as { root: Json }).root)
    expect([...types]).toEqual(expect.arrayContaining(['heading', 'link', 'list', 'listitem', 'table', 'tablerow', 'tablecell']))
  })

  it('builds home sections and skips unknown ones', async () => {
    const { ctx, warnings } = setup()
    const { sections } = await convertFields(
      fields,
      { sections: [{ blockType: 'profiles', items: [{ title: 'Doctor', products: ['home-loan'] }] }, { blockType: 'whyUs', items: [{ title: 'No fee' }] }, { blockType: 'nope' }] },
      ctx,
    )
    expect(sections).toEqual([
      { blockType: 'profiles', items: [{ title: 'Doctor', products: [2] }] },
      { blockType: 'whyUs', points: [{ title: 'No fee' }] },
    ])
    expect(warnings[0]).toContain('unknown section "nope"')
  })
})
