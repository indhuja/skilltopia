import { describe, expect, it } from 'vitest'

import { auditLinks, pageLinks } from '../../scripts/seo-audit-rules.mjs'

const SITE = 'https://gitsu.app'

type Link = { path: string; text: string }
type Page = {
  route: string
  kind: string
  links: { all: Link[]; body: Link[]; content: Link[] }
}

const to = (path: string, text = 'a page'): Link => ({ path, text })

/** `chrome` links count only as `all`; `body` also as body; `content` as all three. */
function page(
  route: string,
  kind: string,
  {
    chrome = [],
    body = [],
    content = [],
  }: { chrome?: Link[]; body?: Link[]; content?: Link[] } = {}
): Page {
  return {
    route,
    kind,
    links: {
      all: [...chrome, ...body, ...content],
      body: [...body, ...content],
      content,
    },
  }
}

/** A healthy site: home → hub (footer) → docs page, which links out twice. */
function site(overrides: Record<string, Page> = {}) {
  const pages: Record<string, Page> = {
    '/': page('/', 'static', { chrome: [to('/resources')] }),
    '/resources': page('/resources', 'static', {
      chrome: [to('/docs')],
      body: [to('/docs/start'), to('/docs/other')],
    }),
    '/docs': page('/docs', 'static', {
      body: [to('/docs/start'), to('/docs/other')],
    }),
    '/download': page('/download', 'static'),
    '/docs/start': page('/docs/start', 'docs', {
      content: [to('/download'), to('/docs/other')],
    }),
    '/docs/other': page('/docs/other', 'docs', {
      content: [to('/docs/start'), to('/resources')],
    }),
    ...overrides,
  }
  return Object.values(pages)
}

const lines = (findings: { route: string; rule: string; actual: string }[]) =>
  findings.map(f => `${f.route}: ${f.rule}: ${f.actual}`)

describe('auditLinks', () => {
  it('passes a healthy site and summarises it', () => {
    const result = auditLinks(site(), [])
    expect(result.failures).toEqual([])
    expect(result.summary).toEqual({
      pages: 6,
      links: 10,
      orphans: 0,
      deadEnds: 0,
      medianInbound: 1,
    })
  })

  it('fails an entry nothing links into from a body, and ignores header and footer links', () => {
    const result = auditLinks(
      site({
        '/resources': page('/resources', 'static', { chrome: [to('/docs/start')] }),
        '/docs': page('/docs', 'static', { body: [to('/docs/other')] }),
        '/docs/other': page('/docs/other', 'docs', {
          content: [to('/download'), to('/resources')],
        }),
      }),
      []
    )
    expect(lines(result.failures)).toEqual([
      '/docs/start: orphan: no inbound link from another page body, related block, index or the hub',
    ])
    expect(result.summary.orphans).toBe(1)
  })

  it('fails a single page (pages/) that nothing links into', () => {
    const result = auditLinks(
      site({ '/scratch': page('/scratch', 'pages') }),
      []
    )
    expect(lines(result.failures)).toContain(
      '/scratch: orphan: no inbound link from another page body, related block, index or the hub'
    )
  })

  it('exempts the static registry pages from the orphan rule', () => {
    const result = auditLinks(site(), [])
    expect(result.failures.some(f => f.route === '/download')).toBe(false)
  })

  it('fails a collection entry with fewer than 2 body links, and only warns for a post', () => {
    const result = auditLinks(
      site({
        '/docs/start': page('/docs/start', 'docs', {
          content: [to('/download'), to('/docs/start')],
        }),
        '/blog/post': page('/blog/post', 'blog', { content: [to('/docs')] }),
        '/resources': page('/resources', 'static', {
          chrome: [to('/docs')],
          body: [to('/docs/start'), to('/docs/other'), to('/blog/post')],
        }),
      }),
      []
    )
    expect(lines(result.failures)).toEqual([
      '/docs/start: dead-end: 1 body link(s) to other pages (need 2)',
    ])
    expect(lines(result.warnings)).toContain(
      '/blog/post: dead-end: 1 body link(s) to other pages (need 2)'
    )
    expect(result.summary.deadEnds).toBe(1)
  })

  it('fails any link to a redirect source, naming the final URL', () => {
    const result = auditLinks(
      site({
        '/docs/start': page('/docs/start', 'docs', {
          content: [to('/download'), to('/docs/other'), to('/blog/old-start')],
        }),
      }),
      [{ source: '/blog/old-start', destination: '/docs/start' }]
    )
    expect(lines(result.failures)).toEqual([
      '/docs/start: link-to-redirect: /blog/old-start redirects; link /docs/start instead',
    ])
  })

  it('fails a redirect chain, a loop, and a target outside the sitemap', () => {
    const result = auditLinks(site(), [
      { source: '/a', destination: '/b' },
      { source: '/b', destination: '/docs/start' },
      { source: '/x', destination: '/y' },
      { source: '/y', destination: '/x' },
      { source: '/gone', destination: '/docs/missing' },
    ])
    expect(lines(result.failures)).toEqual([
      '/a: redirect-chain: /a → /b, which itself redirects',
      '/x: redirect-loop: /x → /y, which itself redirects',
      '/y: redirect-loop: /y → /x, which itself redirects',
      '/gone: redirect-target: /docs/missing is not a sitemap URL',
    ])
  })

  it('warns on vague anchor text, deep pages and single inbound links', () => {
    const result = auditLinks(
      site({
        '/': page('/', 'static'),
        '/docs/other': page('/docs/other', 'docs', {
          content: [to('/docs/start', 'click here'), to('/resources', 'Read more')],
        }),
      }),
      []
    )
    expect(result.failures).toEqual([])
    expect(lines(result.warnings)).toEqual(
      expect.arrayContaining([
        '/docs/other: anchor-text: "click here" → /docs/start',
        '/docs/other: anchor-text: "Read more" → /resources',
        '/docs/start: click-depth: unreachable from /',
      ])
    )
  })

  it('counts clicks breadth-first over every link, footer included', () => {
    const deep = auditLinks(
      site({
        '/': page('/', 'static', { chrome: [to('/download')] }),
        '/download': page('/download', 'static', { chrome: [to('/docs')] }),
        '/docs': page('/docs', 'static', { chrome: [to('/resources')] }),
        '/resources': page('/resources', 'static', {
          body: [to('/docs/start'), to('/docs/other')],
        }),
      }),
      []
    )
    expect(lines(deep.warnings)).toContain(
      '/docs/start: click-depth: 4 clicks from / (over 3)'
    )
    expect(
      lines(auditLinks(site(), []).warnings).some(w => w.includes('click-depth'))
    ).toBe(false)
  })

  it('lists a content page with a single inbound body link', () => {
    const result = auditLinks(
      site({
        '/resources': page('/resources', 'static', { body: [to('/docs/other')] }),
        '/docs': page('/docs', 'static', { body: [to('/docs/other')] }),
      }),
      []
    )
    expect(lines(result.warnings)).toContain(
      '/docs/start: inbound: 1 inbound body link (from /docs/other)'
    )
  })
})

describe('pageLinks', () => {
  const html = `<html><body>
    <header><a href="/docs">Docs</a></header>
    <main>
      <header><a href="/about">Sahil Dave</a></header>
      <nav><a href="/guides">Guides</a><a href="#faq">FAQ</a></nav>
      <article>
        <div data-content-body>
          <a href="/download">the desktop app</a>
          <a href="https://gitsu.app/privacy/">privacy policy</a>
          <a href="https://example.com">elsewhere</a>
        </div>
        <section data-related><a href="/docs/other">Other</a></section>
      </article>
      <footer><a href="/terms">Terms</a></footer>
    </main>
  </body></html>`

  it('splits chrome, body and markdown-body links, dropping external and fragment links', () => {
    const links = pageLinks(html, SITE)
    expect(links.all.map(link => link.path)).toEqual([
      '/docs',
      '/about',
      '/guides',
      '/download',
      '/privacy',
      '/docs/other',
      '/terms',
    ])
    expect(links.body.map(link => link.path)).toEqual([
      '/download',
      '/privacy',
      '/docs/other',
    ])
    expect(links.content).toEqual([
      { path: '/download', text: 'the desktop app' },
      { path: '/privacy', text: 'privacy policy' },
    ])
  })
})
