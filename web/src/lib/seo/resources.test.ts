import { describe, expect, it } from 'vitest'

import type { Article } from '../articles'
import {
  articleMarkdown,
  articleMetadata,
  buildRss,
  resourcesMarkdown,
  resourcesMetadata,
} from './resources'
import { articleBreadcrumbJsonLd, blogPostingJsonLd } from './json-ld'
import {
  buildMarkdownTwins,
  classifyMarkdownRequest,
  prefersMarkdown,
} from './markdown-negotiation'
import { SITE_URL } from './routes'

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
    updated: '2026-09-01',
    category: 'Notes',
    author: 'Skilltopia team',
    tags: ['agents', 'github'],
    draft: false,
    readTime: 3,
    wordCount: 2,
    body: 'The body.',
    headings: [],
    faq: [],
    sources: [],
    related: [],
    redirectFrom: [],
    ...overrides,
  }
}

describe('articleMetadata', () => {
  const metadata = articleMetadata(article())

  it('sets an absolute canonical, the RSS feed and the markdown twin', () => {
    expect(metadata.alternates).toEqual({
      canonical: `${SITE_URL}/blog/a-post`,
      types: {
        'application/rss+xml': [{ url: '/rss.xml', title: 'Skilltopia resources' }],
        'text/markdown': '/blog/a-post.md',
      },
    })
  })

  it('lets a frontmatter canonical win', () => {
    const canonical = 'https://example.com/elsewhere'
    const moved = articleMetadata(article({ canonical }))
    expect(moved.alternates?.canonical).toBe(canonical)
    expect(moved.openGraph).toMatchObject({ url: canonical })
  })

  it('describes the post as an Open Graph article with both dates, authors and tags', () => {
    expect(metadata.openGraph).toMatchObject({
      type: 'article',
      publishedTime: '2026-08-24T00:00:00.000Z',
      modifiedTime: '2026-09-01T00:00:00.000Z',
      authors: ['Skilltopia team'],
      tags: ['agents', 'github'],
    })
    expect(metadata.twitter).toMatchObject({ card: 'summary_large_image' })
  })

  it('names the entry’s own opengraph-image unless the frontmatter sets one', () => {
    expect(metadata.openGraph).toMatchObject({
      images: [{ url: `${SITE_URL}/blog/a-post/opengraph-image.png` }],
    })
    expect(metadata.twitter).toMatchObject({
      images: [`${SITE_URL}/blog/a-post/opengraph-image.png`],
    })

    const custom = articleMetadata(article({ image: '/blog/custom.png' }))
    expect(custom.openGraph).toMatchObject({
      images: [{ url: `${SITE_URL}/blog/custom.png` }],
    })
    expect(custom.twitter).toMatchObject({
      images: [`${SITE_URL}/blog/custom.png`],
    })
  })

  it('falls back to the category as the tag', () => {
    expect(articleMetadata(article({ tags: [] })).openGraph).toMatchObject({
      tags: ['Notes'],
    })
  })
})

describe('resourcesMetadata', () => {
  it('keeps the registry title and adds the feed and markdown alternates', () => {
    const metadata = resourcesMetadata()
    expect(metadata.title).toBe('Skilltopia resources: posts and notes')
    expect(metadata.alternates).toMatchObject({
      canonical: `${SITE_URL}/resources`,
      types: { 'text/markdown': '/resources.md' },
    })
  })
})

describe('blogPostingJsonLd', () => {
  it('carries dateModified, the post’s share image and the publisher logo', () => {
    expect(blogPostingJsonLd(article())).toMatchObject({
      '@type': 'BlogPosting',
      datePublished: '2026-08-24',
      dateModified: '2026-09-01',
      image: `${SITE_URL}/blog/a-post/opengraph-image.png`,
      author: { '@type': 'Organization', name: 'Skilltopia team' },
      publisher: {
        name: 'Skilltopia',
        logo: { '@type': 'ImageObject', url: `${SITE_URL}/logos/skilltopia-logo.png` },
      },
    })
  })
})

describe('articleBreadcrumbJsonLd', () => {
  it('walks Home › Resources › the post', () => {
    expect(
      articleBreadcrumbJsonLd(article()).itemListElement.map(item => [
        item.position,
        item.name,
        item.item,
      ])
    ).toEqual([
      [1, 'Home', SITE_URL],
      [2, 'Journal', `${SITE_URL}/blog`],
      [3, 'A post', `${SITE_URL}/blog/a-post`],
    ])
  })
})

describe('buildRss', () => {
  const rss = buildRss([
    article({ slug: 'new', title: 'Tom & "Jerry" <3', date: '2026-08-30' }),
    article({ slug: 'old', date: '2026-08-22' }),
  ])

  it('lists each post newest first with link, guid and RFC 822 date', () => {
    expect(rss.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true)
    expect(rss.match(/<item>/g)).toHaveLength(2)
    expect(rss.indexOf('/blog/new')).toBeLessThan(rss.indexOf('/blog/old'))
    expect(rss).toContain(
      `<guid isPermaLink="true">${SITE_URL}/blog/new</guid>`
    )
    expect(rss).toContain('<pubDate>Sun, 30 Aug 2026 00:00:00 GMT</pubDate>')
  })

  it('escapes markup in text', () => {
    expect(rss).toContain(
      '<title>Tom &amp; &quot;Jerry&quot; &lt;3</title>'
    )
    expect(rss).not.toContain('<3')
  })
})

describe('markdown twins', () => {
  it('puts the title above the body', () => {
    expect(articleMarkdown(article())).toBe('# A post\n\nThe body.\n')
  })

  it('links every post on the hub twin', () => {
    expect(resourcesMarkdown([article()])).toContain(
      `- [A post](${SITE_URL}/blog/a-post.md): What the post says in one line.`
    )
  })
})

describe('prefersMarkdown', () => {
  it.each([
    ['text/markdown', true],
    ['text/markdown, text/html, */*', true],
    ['text/html;q=0.9, text/markdown', true],
    ['text/markdown;q=0.5, text/html', false],
    ['text/html, text/markdown', false],
    ['text/html,application/xhtml+xml,*/*;q=0.8', false],
    ['text/html,*/*', false],
    ['*/*', false],
    ['text/markdown;q=0', false],
    ['', false],
  ])('%j → %s', (accept, expected) => {
    expect(prefersMarkdown(accept)).toBe(expected)
  })

  it('treats a missing header as HTML', () => {
    expect(prefersMarkdown(null)).toBe(false)
  })
})

describe('classifyMarkdownRequest for the hub and posts', () => {
  const twins = buildMarkdownTwins([
    { kind: 'blog', slug: 'a-post', path: '/blog/a-post' },
  ])

  it.each([
    ['/resources', { kind: 'twin', route: '/resources.md', forced: false }],
    ['/resources/', { kind: 'twin', route: '/resources.md', forced: false }],
    ['/resources.md', { kind: 'twin', route: '/resources.md', forced: true }],
    ['/blog', { kind: 'none' }],
    ['/blog.md', { kind: 'none' }],
    ['/blog/a-post', { kind: 'twin', route: '/blog.md/a-post', forced: false }],
    ['/blog/a-post/', { kind: 'twin', route: '/blog.md/a-post', forced: false }],
    ['/blog/a-post.md', { kind: 'twin', route: '/blog.md/a-post', forced: true }],
    ['/blog/a-draft', { kind: 'not-found' }],
    ['/blog/a-post/opengraph-image.png', { kind: 'none' }],
    ['/download', { kind: 'none' }],
  ])('%s → %j', (pathname, expected) => {
    expect(classifyMarkdownRequest(pathname, twins)).toEqual(expected)
  })
})
