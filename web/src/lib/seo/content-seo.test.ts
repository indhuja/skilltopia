import { describe, expect, it } from 'vitest'

import type { Entry } from '../content'
import {
  articleMarkdown,
  articleMetadata,
  buildRss,
  canonicalLinkHeader,
  markdownTwinHeaders,
} from './resources'
import { buildLlmsTxt, buildSitemap } from './crawl'
import {
  faqPageJsonLd,
  personJsonLd,
} from './json-ld'
import {
  buildMarkdownTwins,
  classifyMarkdownRequest,
  markdownAlternateLink,
  PAGE_TWINS,
} from './markdown-negotiation'
import { PAGES, SITE_URL } from './routes'

function entry(overrides: Partial<Entry> = {}): Entry {
  const slug = overrides.slug ?? 'getting-started'
  return {
    kind: 'blog',
    slug,
    path: `/blog/${slug}`,
    file: `articles/${slug}.md`,
    title: 'Getting started',
    description: 'How to sign in and add a project.',
    date: '2026-09-20',
    formattedDate: 'Sep 20, 2026',
    updated: '2026-09-24',
    category: 'Field notes',
    author: 'Sahil Dave',
    tags: [],
    draft: false,
    readTime: 3,
    wordCount: 600,
    body: 'The body.',
    headings: [],
    keyword: 'gitsu getting started',
    tldr: 'Sign in, pick boards.',
    faq: [
      { q: 'Is it free?', a: 'Web access is free.' },
      { q: 'Where is my data?', a: 'In GitHub.' },
    ],
    sources: ['src/features/onboarding/ProjectPicker.tsx'],
    related: [],
    redirectFrom: [],
    ...overrides,
  }
}

describe('FAQ to JSON-LD', () => {
  it('builds FAQPage from the same list the page renders', () => {
    const page = entry()
    expect(faqPageJsonLd(page.faq)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'Is it free?',
          acceptedAnswer: { '@type': 'Answer', text: 'Web access is free.' },
        },
        {
          '@type': 'Question',
          name: 'Where is my data?',
          acceptedAnswer: { '@type': 'Answer', text: 'In GitHub.' },
        },
      ],
    })
  })

  it('emits nothing for a page without an FAQ', () => {
    expect(faqPageJsonLd([])).toBeNull()
  })
})

describe('contentArticleJsonLd', () => {
  it('describes the founder as a Person with their GitHub profile', () => {
    expect(personJsonLd()).toMatchObject({
      '@type': 'Person',
      name: 'Sahil Dave',
      jobTitle: 'Founder of Coduo Studio',
      url: 'https://www.coduo.co',
      sameAs: ['https://github.com/sahildave'],
    })
  })
})

describe('articleMetadata for content', () => {
  it('uses the page’s own canonical and markdown twin, with a Skilltopia title', () => {
    const metadata = articleMetadata(entry())
    expect(metadata.title).toBe('Getting started — Skilltopia blog')
    expect(metadata.alternates).toMatchObject({
      canonical: `${SITE_URL}/blog/getting-started`,
      types: { 'text/markdown': '/blog/getting-started.md' },
    })
    // Its own image route, named explicitly (11-path-hosted).
    expect(metadata.openGraph).toMatchObject({
      images: [{ url: `${SITE_URL}/blog/getting-started/opengraph-image.png` }],
    })
  })
})

describe('crawl files', () => {
  const entries = [entry({ slug: 'a-post', title: 'A post' }), entry()]

  it('lists every entry in the sitemap, dated by its last update, and no twins', () => {
    const urls = buildSitemap(PAGES, entries).map(item => item.url)
    expect(urls).toEqual(
      expect.arrayContaining([
        `${SITE_URL}/blog/a-post`,
        `${SITE_URL}/blog/getting-started`,
      ])
    )
    expect(urls.some(url => url.endsWith('.md'))).toBe(false)
    expect(buildSitemap([], [entry()])[0].lastModified).toBe('2026-09-24')
  })

  it('leaves the Blog section out when no post is published', () => {
    expect(buildLlmsTxt(PAGES, [])).not.toContain('## Blog')
  })

  it('carries posts in RSS, newest first, with tags as categories', () => {
    const rss = buildRss([
      entry({ slug: 'old', date: '2026-08-01' }),
      entry({ slug: 'new', date: '2026-09-01', tags: ['triage'] }),
    ])
    expect(rss.match(/<item>/g)).toHaveLength(2)
    expect(rss.indexOf('/blog/new')).toBeLessThan(rss.indexOf('/blog/old'))
    expect(rss).toContain('<category>triage</category>')
  })

  it('renders an empty feed when nothing is published', () => {
    expect(buildRss([]).match(/<item>/g)).toBeNull()
  })
})

describe('markdown twins for content', () => {
  const twins = buildMarkdownTwins([
    { kind: 'blog', slug: 'getting-started', path: '/blog/getting-started' },
  ])

  it.each([
    ['/blog/getting-started.md', { kind: 'twin', route: '/blog.md/getting-started', forced: true }],
    ['/blog/unpublished.md', { kind: 'not-found' }],
    ['/guides/unpublished', { kind: 'none' }],
    ['/docs', { kind: 'none' }],
    ['/parity', { kind: 'none' }],
    ['/', { kind: 'twin', route: '/index.md', forced: false }],
    ['/index.md', { kind: 'none' }],
  ])('%s → %j', (pathname, expected) => {
    expect(classifyMarkdownRequest(pathname, twins)).toEqual(expected)
  })

  it('answers with the HTML page as canonical and varies on Accept', () => {
    expect(canonicalLinkHeader(entry())).toBe(
      `<${SITE_URL}/blog/getting-started>; rel="canonical"`
    )
    expect(markdownTwinHeaders(entry())).toEqual({
      'Content-Type': 'text/markdown; charset=utf-8',
      Vary: 'Accept',
      Link: `<${SITE_URL}/blog/getting-started>; rel="canonical"`,
    })
  })

  it('puts the TL;DR above the body and the FAQ below it', () => {
    const markdown = articleMarkdown(entry())
    expect(markdown.startsWith('# Getting started\n\n> **TL;DR** Sign in, pick boards.\n\nThe body.')).toBe(true)
    expect(markdown).toContain('## Frequently asked questions\n\n### Is it free?\n\nWeb access is free.')
  })

})

describe('the agent layer (#954)', () => {
  it('gives home and the hub a markdown twin', () => {
    const twins = buildMarkdownTwins([])
    for (const path of ['/', '/resources']) {
      expect(twins[path]).toBe(PAGE_TWINS[path])
    }
  })

  it('points an HTML page at its markdown copy with a Link value', () => {
    expect(markdownAlternateLink('/blog/triage')).toBe(
      '</blog/triage.md>; rel="alternate"; type="text/markdown"'
    )
    expect(markdownAlternateLink('/')).toBe(
      '</index.md>; rel="alternate"; type="text/markdown"'
    )
  })

})
