import { describe, expect, it } from 'vitest'
import { escapeXml, listPath, pageNumber } from './blog'
import { checkFrom, checkTo, findRedirect, normalisePath } from './redirects'
import { youtubeId } from './youtube'

describe('redirect rules', () => {
  it('tidies addresses', () => {
    expect(normalisePath(' old//page/?a=1#b ')).toBe('/old/page')
    expect(normalisePath('/')).toBe('/')
  })

  it('accepts only pages of this site as the old address', () => {
    expect(checkFrom('/blog/old')).toBe(true)
    for (const bad of ['', '/', '/admin/users', '/api/x', 'https://example.com/a', '/a b']) expect(checkFrom(bad), bad).not.toBe(true)
  })

  it('sends visitors to this site or to https only', () => {
    for (const good of ['/loans', '/', 'https://example.com/a?b=1']) expect(checkTo(good), good).toBe(true)
    for (const bad of ['//evil.example', '/\\evil.example', 'http://example.com', 'javascript:alert(1)', 'data:text/html,x', 'https://', 'loans', '/\t/evil.example'])
      expect(checkTo(bad), bad).not.toBe(true)
  })

  it('follows chains and stops at circles', () => {
    const rule = (from: string, to: string, permanent = true) => ({ from, to, permanent })
    expect(findRedirect([rule('/a', '/b'), rule('/b', '/c', false)], '/a/')).toEqual({ to: '/c', permanent: false })
    expect(findRedirect([rule('/a', '/b'), rule('/b', '/a')], '/a')).toBeNull()
    expect(findRedirect([rule('/a', '/a?x=1')], '/a')).toBeNull()
    expect(findRedirect([rule('/a', 'http://example.com')], '/a')).toBeNull()
    expect(findRedirect([], '/a')).toBeNull()
  })
})

describe('blog helpers', () => {
  it('gives each list page one address', () => {
    expect([listPath('/blog', 1), listPath('/blog', 3)]).toEqual(['/blog', '/blog?page=3'])
    expect([pageNumber(undefined), pageNumber('2'), pageNumber('0'), pageNumber('02'), pageNumber('1e3'), pageNumber(['2', '3'])]).toEqual([
      1, 2, null, null, null, null,
    ])
  })

  it('escapes text for the feed', () => {
    expect(escapeXml('a<b & "c"\u0001')).toBe('a&lt;b &amp; &quot;c&quot;')
  })
})

describe('youtubeId', () => {
  it('reads the usual links and nothing else', () => {
    const id = 'dQw4w9WgXcQ'
    for (const url of [`https://youtu.be/${id}?t=3`, `https://www.youtube.com/watch?v=${id}`, `https://m.youtube.com/shorts/${id}`, `https://youtube-nocookie.com/embed/${id}`])
      expect(youtubeId(url), url).toBe(id)
    for (const url of [`https://evil.example/watch?v=${id}`, 'https://youtube.com/@channel', 'https://youtu.be/short', 'nonsense'])
      expect(youtubeId(url), url).toBeNull()
  })
})
