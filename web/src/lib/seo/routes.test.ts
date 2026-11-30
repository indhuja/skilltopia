import { describe, expect, it } from 'vitest'

import type { Article } from '../articles'
import { buildLlmsTxt, buildSitemap } from './crawl'
import { PAGES, SITE_URL, SITE_NAME } from './routes'

function article(overrides: Partial<Article> = {}): Article {
  const slug = overrides.slug ?? 'a-post'
  return {
    kind: 'blog',
    path: `/blog/${slug}`,
    file: `articles/${slug}.md`,
    slug,
    title: 'A post',
    description: 'What the post says in one line.',
    date: '2026-08-24',
    formattedDate: 'Aug 24, 2026',
    updated: '2026-08-24',
    category: 'Notes',
    author: 'Skilltopia team',
    tags: [],
    draft: false,
    readTime: 3,
    wordCount: 0,
    body: '',
    headings: [],
    faq: [],
    sources: [],
    related: [],
    redirectFrom: [],
    ...overrides,
  }
}

describe('route registry', () => {
  it('lists the hand-written pages once each: the public pages', () => {
    expect(PAGES.map(page => page.path).sort()).toEqual(
      ['/', '/blog', '/resources', '/privacy'].sort()
    )
  })

  it('keeps every title 10-60 and every description 70-160 characters, all unique', () => {
    for (const page of PAGES) {
      expect(page.title.length, page.path).toBeGreaterThanOrEqual(10)
      expect(page.title.length, page.path).toBeLessThanOrEqual(60)
      expect(page.description.length, page.path).toBeGreaterThanOrEqual(70)
      // Home keeps the old site's 164-character description verbatim (#86).
      if (page.path !== '/') expect(page.description.length, page.path).toBeLessThanOrEqual(160)
    }
    expect(new Set(PAGES.map(page => page.title)).size).toBe(PAGES.length)
    expect(new Set(PAGES.map(page => page.description)).size).toBe(PAGES.length)
  })

  it('names the product in the home title', () => {
    expect(PAGES.find(page => page.path === '/')?.title).toContain(SITE_NAME)
  })

  it('points every breadcrumb parent at a registered page', () => {
    const paths = new Set(PAGES.map(page => page.path))
    for (const page of PAGES) {
      if (page.parent !== null) expect(paths.has(page.parent)).toBe(true)
    }
  })
})

describe('buildSitemap', () => {
  it('lists every registry page and every post, dated from the registry and each post’s last update', () => {
    const entries = buildSitemap(PAGES, [
      article({ slug: 'one', date: '2026-08-20', updated: '2026-08-30' }),
      article({ slug: 'two', date: '2026-08-22', updated: '2026-08-22' }),
    ])

    expect(entries.map(entry => entry.url)).toEqual([
      ...PAGES.map(page => `${SITE_URL}${page.path === '/' ? '' : page.path}`),
      `${SITE_URL}/blog/one`,
      `${SITE_URL}/blog/two`,
    ])
    expect(entries.at(-2)?.lastModified).toBe('2026-08-30')
    expect(entries.at(-1)?.lastModified).toBe('2026-08-22')
    for (const page of PAGES) {
      expect(
        entries.find(entry =>
          entry.url.endsWith(page.path === '/' ? SITE_URL : page.path)
        )?.lastModified
      ).toBe(page.lastModified)
    }
  })

  it('drops a post the loader no longer lists', () => {
    const entries = buildSitemap(PAGES, [])
    expect(entries.some(entry => entry.url.includes('/blog/'))).toBe(false)
  })
})

describe('buildLlmsTxt', () => {
  const posts = [
    article({ slug: 'one', title: 'Post one', description: 'First summary.' }),
  ]
  const text = buildLlmsTxt(PAGES, posts)

  it('opens with a heading and a one-line description, then Pages and Blog', () => {
    const lines = text.split('\n')
    expect(lines[0]).toBe('# Skilltopia')
    expect(lines.find(line => line.startsWith('> '))).toBeDefined()
    expect(text.indexOf('## Pages')).toBeGreaterThan(0)
    expect(text.indexOf('## Blog')).toBeGreaterThan(text.indexOf('## Pages'))
  })

  it('links every sitemap URL as a list item with a summary, via its .md copy when it has one', () => {
    const escape = (value: string) =>
      value.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
    for (const { url } of buildSitemap(PAGES, posts)) {
      expect(text).toMatch(
        new RegExp(
          `^- \\[[^\\]]+\\]\\((?:${escape(url)}|${escape(url === SITE_URL ? `${SITE_URL}/index` : url)}\\.md)\\): .+$`,
          'm'
        )
      )
    }
    expect(text).toContain(`- [Post one](${SITE_URL}/blog/one.md): First summary.`)
  })

  it('leaves out pages the registry marks as not for llms.txt', () => {
    const hidden = PAGES.map(page =>
      page.path === '/privacy' ? { ...page, inLlms: false } : page
    )
    expect(buildLlmsTxt(hidden, [])).not.toContain(`${SITE_URL}/privacy`)
  })
})
