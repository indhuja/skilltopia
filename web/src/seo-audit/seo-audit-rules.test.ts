import { describe, expect, it } from 'vitest'

import {
  applyKnownDefects,
  auditLlms,
  auditPage,
  auditSitemap,
  auditUniqueness,
  sitemapLocations,
} from '../../scripts/seo-audit-rules.mjs'

const SITE = 'https://gitsu.app'
const TITLE = 'Download Gitsu for macOS — Gitsu'
const DESCRIPTION =
  'Download the Gitsu desktop app for macOS, a fast keyboard-first client for GitHub Issues and Projects.'
const WORDS = Array.from({ length: 160 }, () => 'word').join(' ')

interface Parts {
  title?: string
  description?: string
  canonical?: string
  social?: string
  jsonLd?: string
  body?: string
}

/** A page every rule passes; each test swaps the one part it is about. */
function page(parts: Parts = {}) {
  const {
    title = `<title>${TITLE}</title>`,
    description = `<meta name="description" content="${DESCRIPTION}">`,
    canonical = `<link rel="canonical" href="${SITE}/download">`,
    social = [
      '<meta property="og:title" content="t">',
      '<meta property="og:description" content="d">',
      '<meta property="og:image" content="https://gitsu.app/opengraph-image.png">',
      '<meta property="og:url" content="https://gitsu.app/download">',
      '<meta name="twitter:card" content="summary_large_image">',
    ].join(''),
    jsonLd = '<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite"}</script>',
    body = `<main><h1>Download Gitsu</h1><p>${WORDS}</p></main>`,
  } = parts
  return `<!DOCTYPE html><html><head>${title}${description}${canonical}${social}${jsonLd}</head><body>${body}</body></html>`
}

const context = {
  siteUrl: SITE,
  expectedCanonical: `${SITE}/download`,
  pagePaths: new Set(['/', '/resources', '/download', '/blog/a-post']),
  files: new Set(['/favicon.png', '/_next/static/chunks/app.css']),
}

function rulesOf(html: string, overrides: Partial<typeof context> = {}) {
  return auditPage(html, { ...context, ...overrides }).failures.map(
    (finding: { rule: string }) => finding.rule
  )
}

describe('auditPage', () => {
  it('passes a page that meets every rule', () => {
    expect(auditPage(page(), context)).toMatchObject({
      failures: [],
      warnings: [],
    })
  })

  describe('title', () => {
    it('fails when missing', () => {
      expect(rulesOf(page({ title: '' }))).toEqual(['title-missing'])
    })

    it('fails under 10 or over 60 characters', () => {
      expect(rulesOf(page({ title: '<title>Gitsu</title>' }))).toEqual([
        'title-length',
      ])
      expect(
        rulesOf(page({ title: `<title>${'x'.repeat(61)}</title>` }))
      ).toEqual(['title-length'])
    })

    it('passes at exactly 10 and 60 characters', () => {
      expect(
        rulesOf(page({ title: `<title>${'x'.repeat(10)}</title>` }))
      ).toEqual([])
      expect(
        rulesOf(page({ title: `<title>${'x'.repeat(60)}</title>` }))
      ).toEqual([])
    })
  })

  describe('meta description', () => {
    it('fails when missing', () => {
      expect(rulesOf(page({ description: '' }))).toEqual([
        'description-missing',
      ])
    })

    it('fails under 70 or over 160 characters', () => {
      const meta = (length: number) =>
        `<meta name="description" content="${'x'.repeat(length)}">`
      expect(rulesOf(page({ description: meta(69) }))).toEqual([
        'description-length',
      ])
      expect(rulesOf(page({ description: meta(161) }))).toEqual([
        'description-length',
      ])
      expect(rulesOf(page({ description: meta(70) }))).toEqual([])
      expect(rulesOf(page({ description: meta(160) }))).toEqual([])
    })
  })

  describe('h1', () => {
    it('fails with none, two, or one that is empty', () => {
      const body = (h1s: string) => `<main>${h1s}<p>${WORDS}</p></main>`
      expect(rulesOf(page({ body: body('') }))).toEqual(['h1-count'])
      expect(rulesOf(page({ body: body('<h1>One</h1><h1>Two</h1>') }))).toEqual(
        ['h1-count']
      )
      expect(rulesOf(page({ body: body('<h1> </h1>') }))).toEqual(['h1-count'])
    })
  })

  describe('canonical', () => {
    it('fails when missing', () => {
      expect(rulesOf(page({ canonical: '' }))).toEqual(['canonical-missing'])
    })

    it('fails when relative, off-site, or another page', () => {
      const link = (href: string) => `<link rel="canonical" href="${href}">`
      expect(rulesOf(page({ canonical: link('/download') }))).toEqual([
        'canonical',
      ])
      expect(
        rulesOf(page({ canonical: link('https://example.com/download') }))
      ).toEqual(['canonical'])
      expect(rulesOf(page({ canonical: link(`${SITE}/resources`) }))).toEqual([
        'canonical',
      ])
    })

    it("passes a post's frontmatter canonical, and fails its own URL then", () => {
      const override = { expectedCanonical: 'https://dev.to/gitsu/a-post' }
      expect(
        rulesOf(
          page({
            canonical:
              '<link rel="canonical" href="https://dev.to/gitsu/a-post">',
          }),
          override
        )
      ).toEqual([])
      expect(rulesOf(page(), override)).toEqual(['canonical'])
    })
  })

  describe('social meta', () => {
    it.each([
      'og:title',
      'og:description',
      'og:image',
      'og:url',
      'twitter:card',
    ])('fails without %s', name => {
      const social = page()
        .match(/<meta (?:property|name)="(?:og|twitter):[^>]*>/g)!
        .filter(tag => !tag.includes(`"${name}"`))
        .join('')
      const result = auditPage(page({ social }), context)
      expect(result.failures).toEqual([
        { rule: 'social-meta', actual: `missing ${name}` },
      ])
    })
  })

  describe('JSON-LD', () => {
    const block = (json: string) =>
      `<script type="application/ld+json">${json}</script>`

    it('fails a block that does not parse', () => {
      expect(rulesOf(page({ jsonLd: block('{"@context":') }))).toEqual([
        'json-ld',
      ])
    })

    it('fails a block without @context or @type', () => {
      expect(rulesOf(page({ jsonLd: block('{"@type":"WebSite"}') }))).toEqual([
        'json-ld',
      ])
      expect(
        rulesOf(page({ jsonLd: block('{"@context":"https://schema.org"}') }))
      ).toEqual(['json-ld'])
    })

    it('passes an array of complete blocks', () => {
      expect(
        rulesOf(
          page({
            jsonLd: block(
              '[{"@context":"https://schema.org","@type":"WebSite"},{"@context":"https://schema.org","@type":"Organization"}]'
            ),
          })
        )
      ).toEqual([])
    })
  })

  describe('img alt', () => {
    const body = (img: string) =>
      `<main><h1>Hi there</h1>${img}<p>${WORDS}</p></main>`

    it('fails an <img> with no alt attribute', () => {
      expect(rulesOf(page({ body: body('<img src="/a.webp">') }))).toEqual([
        'img-alt',
      ])
    })

    it('passes alt="" and a written alt', () => {
      expect(
        rulesOf(
          page({
            body: body(
              '<img src="/a.webp" alt=""><img src="/b.webp" alt="A cat">'
            ),
          })
        )
      ).toEqual([])
    })
  })

  describe('internal links', () => {
    const body = (links: string) =>
      `<main><h1 id="top">Hi there</h1>${links}<p>${WORDS}</p></main>`
    const a = (href: string) => `<a href="${href}">x</a>`

    it.each([
      '/resources',
      '/resources/',
      `${SITE}/download`,
      SITE,
      '/favicon.png',
      '/_next/static/chunks/app.css',
      '/sitemap.xml',
      '/rss.xml',
      '/llms.txt',
      '/resources.md',
      '/blog/a-post.md',
      '/opengraph-image.png',
      '/blog/a-post/opengraph-image.png?abc123',
      '#top',
      '#',
      'https://github.com/gitsu',
      'mailto:support@gitsu.app',
      '/resources?utm_source=x#top',
    ])('passes %s', href => {
      expect(rulesOf(page({ body: body(a(href)) }))).toEqual([])
    })

    it.each([
      '/pricing',
      `${SITE}/releases/Gitsu.dmg`,
      '/missing.png',
      '/blog/draft-post',
      '/blog/draft-post.md',
      '/draft/opengraph-image.png',
      '#no-such-id',
    ])('fails %s', href => {
      expect(
        auditPage(page({ body: body(a(href)) }), context).failures
      ).toEqual([expect.objectContaining({ rule: 'broken-link' })])
    })

    it('checks <link href> as well as <a href>', () => {
      expect(
        rulesOf(
          page({
            canonical: `<link rel="canonical" href="${SITE}/download"><link rel="alternate" href="${SITE}/nope.xml">`,
          })
        )
      ).toEqual(['broken-link'])
    })
  })

  describe('warnings', () => {
    it('warns on a skipped heading level, and does not fail', () => {
      const result = auditPage(
        page({
          body: `<main><h1>Hi there</h1><h2>a</h2><h4>b</h4><p>${WORDS}</p></main>`,
        }),
        context
      )
      expect(result.failures).toEqual([])
      expect(result.warnings).toEqual([
        { rule: 'heading-skip', actual: 'h2 then h4 "b"' },
      ])
    })

    it('warns on a thin page unless it is legal', () => {
      const thin = page({
        body: '<main><h1>Hi there</h1><p>few words</p></main>',
      })
      expect(auditPage(thin, context).warnings).toEqual([
        expect.objectContaining({ rule: 'thin-content' }),
      ])
      expect(auditPage(thin, { ...context, legal: true }).warnings).toEqual([])
    })
  })
})

describe('auditUniqueness', () => {
  it('fails every page sharing a title or description', () => {
    expect(
      auditUniqueness([
        { route: '/a', title: 'Same title', description: 'One description' },
        { route: '/b', title: 'Same title', description: 'Two description' },
        { route: '/c', title: 'Other title', description: 'Two description' },
      ])
    ).toEqual([
      {
        route: '/a',
        rule: 'title-duplicate',
        actual: '"Same title" also on /b',
      },
      {
        route: '/b',
        rule: 'title-duplicate',
        actual: '"Same title" also on /a',
      },
      {
        route: '/b',
        rule: 'description-duplicate',
        actual: '"Two description" also on /c',
      },
      {
        route: '/c',
        rule: 'description-duplicate',
        actual: '"Two description" also on /b',
      },
    ])
  })

  it('passes distinct pages', () => {
    expect(
      auditUniqueness([
        { route: '/a', title: 'A title', description: 'A description' },
        { route: '/b', title: 'B title', description: 'B description' },
      ])
    ).toEqual([])
  })
})

describe('auditSitemap', () => {
  const expected = [SITE, `${SITE}/resources`, `${SITE}/blog/a-post`]
  const xml = (urls: string[]) =>
    `<?xml version="1.0"?><urlset>${urls.map(url => `<url><loc>${url}</loc></url>`).join('')}</urlset>`

  it('passes exactly the registry pages plus published posts', () => {
    expect(auditSitemap(sitemapLocations(xml(expected)), expected)).toEqual([])
  })

  it('fails a missing page, an extra URL, and a duplicate', () => {
    expect(
      auditSitemap(
        sitemapLocations(
          xml([SITE, `${SITE}/resources`, `${SITE}/resources`, `${SITE}/blog/draft`])
        ),
        expected
      )
    ).toEqual([
      { rule: 'sitemap', actual: `missing ${SITE}/blog/a-post` },
      { rule: 'sitemap', actual: `unexpected ${SITE}/blog/draft` },
      { rule: 'sitemap', actual: 'lists a URL more than once' },
    ])
  })
})

describe('applyKnownDefects', () => {
  const defect = {
    route: '/download',
    rule: 'broken-link',
    actual: 'https://gitsu.app/releases/Gitsu.dmg',
    issue: '#859',
  }

  it('turns a tracked failure into a warning naming its issue', () => {
    const other = { route: '/', rule: 'h1-count', actual: '2 <h1>' }
    const { failures, warnings } = applyKnownDefects(
      [
        { route: defect.route, rule: defect.rule, actual: defect.actual },
        other,
      ],
      [defect]
    )
    expect(failures).toEqual([other])
    expect(warnings).toEqual([
      {
        route: '/download',
        rule: 'broken-link',
        actual: 'https://gitsu.app/releases/Gitsu.dmg (known defect, #859)',
      },
    ])
  })

  it('fails an entry that no longer fires', () => {
    expect(applyKnownDefects([], [defect]).failures).toEqual([
      expect.objectContaining({
        route: '/download',
        rule: 'stale-known-defect',
      }),
    ])
  })
})

describe('auditLlms (#954)', () => {
  const llmsTxt = [
    '# Gitsu',
    '',
    '> Summary.',
    '',
    '## When to use Gitsu',
    '',
    '## For agents',
    '',
    'Append `.md` to a URL, or send `Accept: text/markdown`.',
    `- [Guide](${SITE}/guides/a.md): A guide.`,
    `- [Home](${SITE}/index.md): Home.`,
    '',
    '## Optional',
    '',
    `- [Terms](${SITE}/terms): Terms.`,
    '',
  ].join('\n')
  const pages = [
    { url: `${SITE}/guides/a`, title: 'Guide A' },
    { url: `${SITE}/docs/b`, title: 'Doc B' },
  ]
  const llmsFull = [
    '# Gitsu: full content',
    '',
    '---',
    '',
    `Source: ${SITE}/guides/a`,
    '',
    '# Guide A',
    '',
    '---',
    '',
    `Source: ${SITE}/docs/b`,
    '',
    '# Doc B',
    '',
  ].join('\n')
  const input = {
    llmsTxt,
    llmsFull,
    pages,
    siteUrl: SITE,
    hasMarkdown: () => true,
  }

  it('passes a complete agent layer', () => {
    expect(auditLlms(input)).toEqual([])
  })

  it('fails when an agent section or the markdown line is missing', () => {
    const rules = auditLlms({
      ...input,
      llmsTxt: llmsTxt
        .replace('## For agents\n', '')
        .replaceAll('`.md`', 'a copy'),
    })
    expect(rules.map(finding => finding.actual)).toEqual([
      'no "## For agents" section',
      'no line saying how to get markdown',
    ])
  })

  it('fails a .md link with no built copy, once per path', () => {
    expect(
      auditLlms({ ...input, hasMarkdown: path => path !== '/guides/a.md' })
    ).toEqual([
      {
        route: '/llms.txt',
        rule: 'llms-markdown-link',
        actual: '/guides/a.md has no built copy',
      },
    ])
  })

  it('fails llms-full.txt when a content page is left out', () => {
    const missing = llmsFull.slice(0, llmsFull.indexOf(`Source: ${SITE}/docs/b`))
    expect(auditLlms({ ...input, llmsFull: missing })).toEqual([
      { route: '/llms-full.txt', rule: 'llms-full', actual: `missing ${SITE}/docs/b` },
      { route: '/llms-full.txt', rule: 'llms-full', actual: '1 pages (want 2)' },
    ])
  })
})
