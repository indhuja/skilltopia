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
  articleBreadcrumbJsonLd,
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
  const kind = overrides.kind ?? 'docs'
  const slug = overrides.slug ?? 'getting-started'
  return {
    kind,
    slug,
    path:
      kind === 'pages'
        ? `/${slug}`
        : kind === 'blog'
          ? `/blog/${slug}`
          : `/${kind}/${slug}`,
    file: `content/${kind}/${slug}.md`,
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

describe('articleBreadcrumbJsonLd for content', () => {
  const trail = (page: Entry) =>
    articleBreadcrumbJsonLd(page).itemListElement.map(item => [
      item.name,
      item.item,
    ])

  it('walks Home › Page for a single page', () => {
    expect(
      trail(entry({ kind: 'pages', slug: 'pricing', title: 'Pricing' }))
    ).toEqual([
      ['Home', SITE_URL],
      ['Pricing', `${SITE_URL}/pricing`],
    ])
  })
})

describe('articleMetadata for content', () => {
  it('uses the page’s own canonical and markdown twin, with a Skilltopia title', () => {
    const metadata = articleMetadata(entry())
    expect(metadata.title).toBe('Getting started — Skilltopia')
    expect(metadata.alternates).toMatchObject({
      canonical: `${SITE_URL}/docs/getting-started`,
      types: { 'text/markdown': '/docs/getting-started.md' },
    })
    // Its own image route, named explicitly (11-path-hosted).
    expect(metadata.openGraph).toMatchObject({
      images: [{ url: `${SITE_URL}/docs/getting-started/opengraph-image.png` }],
    })
  })

  it('gives a single page the site image, since it may have no opengraph-image route', () => {
    const metadata = articleMetadata(entry({ kind: 'pages', slug: 'pricing' }))
    expect(metadata.openGraph).toMatchObject({
      images: [{ url: `${SITE_URL}/opengraph-image.png` }],
    })
  })
})

describe('crawl files with collections', () => {
  const entries = [
    entry({ kind: 'blog', slug: 'a-post', title: 'A post' }),
    entry({ kind: 'guides', slug: 'triage', title: 'Triage' }),
    entry(),
    entry({ kind: 'pages', slug: 'pricing', title: 'Pricing' }),
  ]

  it('lists every entry in the sitemap, dated by its last update, and no twins', () => {
    const urls = buildSitemap(PAGES, entries).map(item => item.url)
    expect(urls).toEqual(
      expect.arrayContaining([
        `${SITE_URL}/blog/a-post`,
        `${SITE_URL}/guides/triage`,
        `${SITE_URL}/docs/getting-started`,
        `${SITE_URL}/pricing`,
      ])
    )
    expect(urls.some(url => url.endsWith('.md'))).toBe(false)
    expect(buildSitemap([], [entry()])[0].lastModified).toBe('2026-09-24')
  })

  it('leaves the Blog section out when no post is published', () => {
    expect(buildLlmsTxt(PAGES, [entry()])).not.toContain('## Blog')
  })

  it('carries posts and guides in RSS, newest first, with tags as categories', () => {
    const rss = buildRss([
      entry({ kind: 'blog', slug: 'old', date: '2026-08-01' }),
      entry({ kind: 'guides', slug: 'new', date: '2026-09-01', tags: ['triage'] }),
      entry(),
    ])
    expect(rss.match(/<item>/g)).toHaveLength(2)
    expect(rss.indexOf('/guides/new')).toBeLessThan(rss.indexOf('/blog/old'))
    expect(rss).toContain('<category>triage</category>')
    expect(rss).not.toContain('/docs/getting-started')
  })

  it('renders an empty feed when nothing is published', () => {
    expect(buildRss([]).match(/<item>/g)).toBeNull()
  })
})

describe('markdown twins for content', () => {
  const twins = buildMarkdownTwins([
    { kind: 'docs', slug: 'getting-started', path: '/docs/getting-started' },
    { kind: 'pages', slug: 'pricing', path: '/pricing' },
  ])

  it.each([
    ['/docs/getting-started', { kind: 'twin', route: '/content.md/docs/getting-started', forced: false }],
    ['/docs/getting-started.md', { kind: 'twin', route: '/content.md/docs/getting-started', forced: true }],
    ['/pricing', { kind: 'twin', route: '/content.md/pages/pricing', forced: false }],
    ['/pricing.md', { kind: 'twin', route: '/content.md/pages/pricing', forced: true }],
    ['/docs/unpublished', { kind: 'not-found' }],
    ['/guides/unpublished.md', { kind: 'not-found' }],
    ['/docs', { kind: 'twin', route: '/collection.md/docs', forced: false }],
    ['/docs.md', { kind: 'twin', route: '/collection.md/docs', forced: true }],
    ['/docs/getting-started/opengraph-image.png', { kind: 'none' }],
    ['/parity', { kind: 'none' }],
    ['/', { kind: 'twin', route: '/index.md', forced: false }],
    ['/index.md', { kind: 'none' }],
  ])('%s → %j', (pathname, expected) => {
    expect(classifyMarkdownRequest(pathname, twins)).toEqual(expected)
  })

  it('answers with the HTML page as canonical and varies on Accept', () => {
    expect(canonicalLinkHeader(entry())).toBe(
      `<${SITE_URL}/docs/getting-started>; rel="canonical"`
    )
    expect(markdownTwinHeaders(entry())).toEqual({
      'Content-Type': 'text/markdown; charset=utf-8',
      Vary: 'Accept',
      Link: `<${SITE_URL}/docs/getting-started>; rel="canonical"`,
    })
  })

  it('puts the TL;DR above the body and the FAQ below it', () => {
    const markdown = articleMarkdown(entry())
    expect(markdown.startsWith('# Getting started\n\n> **TL;DR** Sign in, pick boards.\n\nThe body.')).toBe(true)
    expect(markdown).toContain('## Frequently asked questions\n\n### Is it free?\n\nWeb access is free.')
  })

})

describe('the agent layer (#954)', () => {
  const entries = [
    entry({ kind: 'blog', slug: 'a-post', title: 'A post' }),
    entry({
      kind: 'guides',
      slug: 'connect-claude-code-to-github-projects-mcp',
      title: 'Connect Claude Code',
      description: 'Set up the MCP server.',
    }),
    entry({ kind: 'features', slug: 'mcp-server', title: 'The MCP server' }),
    entry(),
    entry({ kind: 'pages', slug: 'pricing', title: 'Pricing' }),
  ]
  const text = buildLlmsTxt(PAGES, entries)

  it('gives every collection index and home a markdown twin', () => {
    const twins = buildMarkdownTwins([])
    for (const path of ['/', '/resources']) {
      expect(twins[path]).toBe(PAGE_TWINS[path])
    }
  })

  it('points an HTML page at its markdown copy with a Link value', () => {
    expect(markdownAlternateLink('/guides/triage')).toBe(
      '</guides/triage.md>; rel="alternate"; type="text/markdown"'
    )
    expect(markdownAlternateLink('/')).toBe(
      '</index.md>; rel="alternate"; type="text/markdown"'
    )
  })

})
