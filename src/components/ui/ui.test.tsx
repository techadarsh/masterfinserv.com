import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { JsonLd } from '@/lib/seo/json-ld'
import { headingsOf, Prose, type RichTextValue } from './Prose'
import { oldestDate, RateNote } from './RateNote'

const text = (t: string) => ({ type: 'text', text: t, format: 0, version: 1 })
const doc = (...children: unknown[]): RichTextValue => ({ root: { type: 'root', children, version: 1 } })
const html = (...children: unknown[]) => renderToStaticMarkup(<Prose value={doc(...children)} />)
const link = (fields: object) => ({ type: 'paragraph', children: [{ type: 'link', fields, children: [text('here')] }] })

describe('Prose', () => {
  it('gives headings the ids that headingsOf lists', () => {
    const h = { type: 'heading', tag: 'h2', children: [text('What is FOIR?')] }
    expect(html(h)).toContain('<h2 id="what-is-foir">What is FOIR?</h2>')
    expect(headingsOf(doc(h))).toEqual([{ id: 'what-is-foir', text: 'What is FOIR?' }])
  })
  it('turns internal links into addresses, and drops links to unpublished pages', () => {
    const to = (relationTo: string, value: unknown) => html(link({ linkType: 'internal', doc: { relationTo, value } }))
    expect(to('loan-products', { slug: 'home-loan' })).toContain('href="/loans/home-loan"')
    expect(to('posts', { slug: 'a' })).toContain('href="/blog/a"')
    expect(to('posts', 7)).toBe('<div class="prose max-w-[68ch]"><p>here</p></div>')
  })
  it('keeps only the words of a link that could run a script', () => {
    const to = (url: string) => html(link({ linkType: 'custom', url }))
    for (const url of ['javascript:alert(1)', 'java\nscript:alert(1)', 'data:text/html,x', 'vbscript:x', '//evil.example'])
      expect(to(url), url).toBe('<div class="prose max-w-[68ch]"><p>here</p></div>')
    expect(to('https://cms.rbi.org.in')).toContain('href="https://cms.rbi.org.in"')
  })
  it('renders every block the editor offers', () => {
    const block = (fields: object) => ({ type: 'block', fields })
    const out = html(
      block({ blockType: 'callout', tone: 'warning', text: 'Never pay first.' }),
      block({ blockType: 'faqBlock', heading: 'Questions', items: [{ q: 'Why?', a: 'Because.' }] }),
      block({ blockType: 'ctaBlock', heading: 'Ready?', buttonLabel: 'Check eligibility', buttonUrl: '/apply' }),
    )
    for (const part of ['Take care', 'Never pay first.', '<summary', 'Because.', 'href="/apply"']) expect(out).toContain(part)
    expect(out).not.toMatch(/unknown/i)
  })
  it('renders tables with header cells', () => {
    const cell = (t: string, headerState = 0) => ({ type: 'tablecell', headerState, children: [text(t)] })
    const out = html({ type: 'table', children: [{ type: 'tablerow', children: [cell('Fee', 1), cell('₹100')] }] })
    expect(out).toMatch(/<th[^>]*>Fee<\/th><td[^>]*>₹100<\/td>/)
  })
  it('is nothing when empty', () => expect(renderToStaticMarkup(<Prose value={null} />)).toBe(''))
})

describe('RateNote', () => {
  it('always carries the date and who decides', () =>
    expect(renderToStaticMarkup(<RateNote asOf="2026-12-26" />)).toContain(
      'Indicative, as of 26 Dec 2026. The lender decides the final rate and charges.',
    ))
  it('uses the oldest date of a list', () => expect(oldestDate(['2026-12-26', null, '2026-11-01'])).toBe('2026-11-01'))
})

it('JSON-LD text cannot close its script', () =>
  expect(renderToStaticMarkup(<JsonLd data={{ name: '</script><b>' }} />)).not.toContain('</script><b>'))
