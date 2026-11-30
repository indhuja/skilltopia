/**
 * Astro kit: github-projects landing/scripts/seo-audit-rules.mjs at the pin,
 * plus the path-hosted rules (Brain 11-path-hosted.md "The audit"): base-path
 * aware `internalPath`, `offBasePath` / `off-base-link`, `HOST_LINKS`, and no
 * `/robots.txt` (coduo.co owns it).
 *
 * The Public Website's SEO audit rules (#844), kept free of file I/O so the
 * root vitest suite can drive every rule with a few lines of HTML.
 * `seo-audit.mjs` reads the build and feeds them.
 *
 * Fail thresholds follow OpenSEO's site audit
 * (every-app/open-seo, src/server/lib/audit/issues/page-reporters.ts).
 */
import { parse } from 'node-html-parser'

export const TITLE_LENGTH = { min: 10, max: 60 }
export const DESCRIPTION_LENGTH = { min: 70, max: 160 }
export const THIN_CONTENT_WORDS = 150

const REQUIRED_SOCIAL_META = [
  ['property', 'og:title'],
  ['property', 'og:description'],
  ['property', 'og:image'],
  ['property', 'og:url'],
  ['name', 'twitter:card'],
]

/** Files the build generates rather than copies from `public/`. */
const GENERATED_PATHS = new Set([
  '/sitemap.xml',
  '/rss.xml',
  '/llms.txt',
])

const text = node => node.text.replace(/\s+/g, ' ').trim()

/**
 * Absolute same-origin URLs outside the base path that a page may link to on
 * purpose (a coduo.co host page). Keyed by absolute URL, so a relative href to
 * the same path still fails. Each needs a reason.
 */
export const HOST_LINKS = new Set([
  // The content byline's Coduo Studio link: the host owns the studio page.
  'https://www.coduo.co/',
])

/** Same-origin pathname of an href, or `null` for an external or non-http one. */
function sameOriginPath(href, siteUrl) {
  if (href.startsWith('//')) return null
  let url
  try {
    url = new URL(href, `${siteUrl}/`)
  } catch {
    return null
  }
  if (url.origin !== new URL(siteUrl).origin) return null
  return url.pathname
}

/** `/<slug>` for `https://www.coduo.co/<slug>`, `''` at a domain root. */
function basePathOf(siteUrl) {
  return new URL(siteUrl).pathname.replace(/\/+$/, '')
}

/**
 * Route of an internal href with the site's base path stripped
 * (`/<slug>/privacy` → `/privacy`), or `null` for an external or non-http
 * one, or a same-origin path outside the base path (see `offBasePath`).
 * Query and fragment are dropped: they never change which file answers.
 */
export function internalPath(href, siteUrl) {
  const path = sameOriginPath(href, siteUrl)
  if (path === null) return null
  const base = basePathOf(siteUrl)
  if (!base) return path
  if (path === base) return '/'
  return path.startsWith(`${base}/`) ? path.slice(base.length) : null
}

/**
 * The same-origin path of an href that leaves the base path, unless it is a
 * listed `HOST_LINKS` page; `null` otherwise. On a path-hosted site a bare
 * `/privacy` opens coduo.co's privacy page, not this site's.
 */
export function offBasePath(href, siteUrl) {
  const path = sameOriginPath(href, siteUrl)
  if (path === null || internalPath(href, siteUrl) !== null) return null
  let absolute
  try {
    const url = new URL(href)
    absolute = url.origin + url.pathname
  } catch {
    absolute = null
  }
  return HOST_LINKS.has(absolute) ? null : path
}

function trimSlash(path) {
  return path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path
}

/**
 * Whether an internal path resolves: a sitemap page, a file the site serves
 * (`public/`, `/_next/static/`), a generated crawl file, a page's markdown
 * twin, or a page's share image.
 */
export function resolvesInternally(path, { pagePaths, files }) {
  const clean = trimSlash(path)
  if (pagePaths.has(clean) || files.has(clean) || GENERATED_PATHS.has(clean)) {
    return true
  }
  if (clean.endsWith('.md')) return pagePaths.has(clean.slice(0, -3) || '/')
  // Astro kit: share images are `.png` files (a Worker serves an
  // extensionless asset as octet-stream).
  const image = clean.match(/^(.*)\/opengraph-image(?:\.png)?$/)
  if (image) return image[1] === '' || pagePaths.has(image[1])
  return false
}

function lengthRule(rule, value, bounds) {
  if (!value) return [{ rule: `${rule}-missing`, actual: 'none' }]
  if (value.length < bounds.min || value.length > bounds.max) {
    return [
      {
        rule: `${rule}-length`,
        actual: `${value.length} chars (${bounds.min}–${bounds.max}): "${value}"`,
      },
    ]
  }
  return []
}

/**
 * Every single-page rule. `expectedCanonical` is the page's own absolute URL,
 * or a post's frontmatter `canonical` when it sets one.
 */
export function auditPage(
  html,
  { siteUrl, expectedCanonical, pagePaths, files, legal = false }
) {
  const root = parse(html)
  const failures = []
  const warnings = []
  const fail = (rule, actual) => failures.push({ rule, actual })

  const title = root.querySelector('head title')
  const titleText = title ? text(title) : ''
  failures.push(...lengthRule('title', titleText, TITLE_LENGTH))

  const description =
    root
      .querySelector('meta[name="description"]')
      ?.getAttribute('content')
      ?.trim() ?? ''
  failures.push(...lengthRule('description', description, DESCRIPTION_LENGTH))

  const h1s = root.querySelectorAll('h1')
  const filledH1s = h1s.filter(h1 => text(h1))
  if (h1s.length !== 1 || filledH1s.length !== 1) {
    fail(
      'h1-count',
      `${h1s.length} <h1> (${filledH1s.length} non-empty): ${filledH1s
        .map(h1 => `"${text(h1)}"`)
        .join(', ')}`
    )
  }

  const canonical = root
    .querySelector('link[rel="canonical"]')
    ?.getAttribute('href')
  if (!canonical) {
    fail('canonical-missing', 'none')
  } else if (!/^https:\/\//.test(canonical)) {
    fail('canonical', `${canonical} is not absolute`)
  } else if (canonical !== expectedCanonical) {
    fail('canonical', `${canonical} (expected ${expectedCanonical})`)
  }

  for (const [attribute, name] of REQUIRED_SOCIAL_META) {
    const content = root
      .querySelector(`meta[${attribute}="${name}"]`)
      ?.getAttribute('content')
      ?.trim()
    if (!content) fail('social-meta', `missing ${name}`)
  }

  for (const script of root.querySelectorAll(
    'script[type="application/ld+json"]'
  )) {
    let data
    try {
      data = JSON.parse(script.text)
    } catch (error) {
      fail('json-ld', `does not parse: ${error.message}`)
      continue
    }
    for (const block of Array.isArray(data) ? data : [data]) {
      for (const key of ['@context', '@type']) {
        if (!block || typeof block !== 'object' || !(key in block)) {
          fail('json-ld', `missing ${key}: ${script.text.slice(0, 80)}`)
        }
      }
    }
  }

  for (const img of root.querySelectorAll('img')) {
    if (!img.hasAttribute('alt')) {
      fail('img-alt', img.getAttribute('src') ?? '<img> without src')
    }
  }

  const ids = new Set(
    root.querySelectorAll('[id]').map(element => element.getAttribute('id'))
  )
  for (const element of root.querySelectorAll('[href]')) {
    const href = element.getAttribute('href').trim()
    if (href === '#') continue
    if (href.startsWith('#')) {
      if (!ids.has(decodeURIComponent(href.slice(1)))) {
        fail('broken-link', `${href} (no element with that id)`)
      }
      continue
    }
    if (offBasePath(href, siteUrl) !== null) {
      fail('off-base-link', href)
      continue
    }
    const path = internalPath(href, siteUrl)
    if (path !== null && !resolvesInternally(path, { pagePaths, files })) {
      fail('broken-link', href)
    }
  }

  let previousLevel = 0
  for (const heading of root.querySelectorAll('h1, h2, h3, h4, h5, h6')) {
    const level = Number(heading.tagName[1])
    if (previousLevel && level > previousLevel + 1) {
      warnings.push({
        rule: 'heading-skip',
        actual: `h${previousLevel} then h${level} "${text(heading)}"`,
      })
    }
    previousLevel = level
  }

  const robots =
    root.querySelector('meta[name="robots"]')?.getAttribute('content') ?? ''
  if (!legal && !/noindex/i.test(robots)) {
    const body = root.querySelector('main') ?? root.querySelector('body')
    if (body) {
      for (const hidden of body.querySelectorAll('script, style, noscript')) {
        hidden.remove()
      }
    }
    const words = body ? text(body).split(' ').filter(Boolean).length : 0
    if (words < THIN_CONTENT_WORDS) {
      warnings.push({
        rule: 'thin-content',
        actual: `${words} words (under ${THIN_CONTENT_WORDS})`,
      })
    }
  }

  return { failures, warnings, title: titleText, description }
}

/** One failure per page whose title or description another page also uses. */
export function auditUniqueness(pages) {
  const failures = []
  for (const field of ['title', 'description']) {
    const owners = new Map()
    for (const page of pages) {
      if (!page[field]) continue
      owners.set(page[field], [...(owners.get(page[field]) ?? []), page.route])
    }
    for (const [value, routes] of owners) {
      if (routes.length < 2) continue
      for (const route of routes) {
        failures.push({
          route,
          rule: `${field}-duplicate`,
          actual: `"${value}" also on ${routes.filter(r => r !== route).join(', ')}`,
        })
      }
    }
  }
  return failures
}

/** The sitemap must list exactly the registry pages plus published posts. */
export function auditSitemap(sitemapUrls, expectedUrls) {
  const listed = new Set(sitemapUrls)
  const expected = new Set(expectedUrls)
  const failures = []
  for (const url of expected) {
    if (!listed.has(url))
      failures.push({ rule: 'sitemap', actual: `missing ${url}` })
  }
  for (const url of listed) {
    if (!expected.has(url)) {
      failures.push({ rule: 'sitemap', actual: `unexpected ${url}` })
    }
  }
  if (listed.size !== sitemapUrls.length) {
    failures.push({ rule: 'sitemap', actual: 'lists a URL more than once' })
  }
  return failures
}

/** The sections every `llms.txt` carries (#954), by their `## ` heading. */
/** Astro kit: `## When to use <product>` is matched by its prefix, so the rule carries no product name. */
export const LLMS_SECTIONS = ['When to use ', 'For agents', 'Optional']

/**
 * The agent layer (#954): `llms.txt` has its agent sections and the markdown
 * convention line, every `.md` link in it has a built copy, and
 * `llms-full.txt` carries every content page, by source URL and H1.
 * `hasMarkdown(path)` answers whether the build produced the copy at `path`.
 *
 * @param {{ llmsTxt: string, llmsFull: string, pages: { url: string, title: string }[], siteUrl: string, hasMarkdown: (path: string) => boolean }} input
 */
export function auditLlms({ llmsTxt, llmsFull, pages, siteUrl, hasMarkdown }) {
  const failures = []
  const fail = (route, rule, actual) => failures.push({ route, rule, actual })

  for (const name of LLMS_SECTIONS) {
    const heading = name.endsWith(' ') ? new RegExp(`\\n## ${name}\\S.*\\n`) : null
    if (heading ? !heading.test(llmsTxt) : !llmsTxt.includes(`\n## ${name}\n`)) {
      fail('/llms.txt', 'llms-section', `no "## ${name}" section`)
    }
  }
  // Astro kit: no Accept negotiation (Workers static assets), so the `.md` line is the whole instruction.
  if (!llmsTxt.includes('`.md`')) {
    fail('/llms.txt', 'llms-section', 'no line saying how to get markdown')
  }

  const links = [...llmsTxt.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)]
    .map(match => internalPath(match[1], siteUrl))
    .filter(path => path?.endsWith('.md'))
  for (const path of new Set(links)) {
    if (!hasMarkdown(path)) fail('/llms.txt', 'llms-markdown-link', `${path} has no built copy`)
  }

  const sources = new Set(
    // An article body may carry its own `Source:` lines; only a URL counts.
    [...llmsFull.matchAll(/^Source: (https?:\/\/\S+)$/gm)].map(match => match[1])
  )
  for (const { url, title } of pages) {
    if (!sources.has(url) || !llmsFull.includes(`\n# ${title}\n`)) {
      fail('/llms-full.txt', 'llms-full', `missing ${url}`)
    }
  }
  if (sources.size !== pages.length) {
    fail('/llms-full.txt', 'llms-full', `${sources.size} pages (want ${pages.length})`)
  }
  return failures
}

/** `<loc>` values of a sitemap, parsed as markup rather than matched. */
export function sitemapLocations(xml) {
  return parse(xml)
    .querySelectorAll('loc')
    .map(loc => loc.text.trim())
}

/**
 * Splits out failures a ticket already tracks. A tracked failure prints as a
 * warning naming its issue; an entry that no longer fails is itself a failure,
 * so a fixed defect cannot leave its exception behind.
 */
export function applyKnownDefects(failures, known) {
  const matches = entry => finding =>
    finding.route === entry.route &&
    finding.rule === entry.rule &&
    finding.actual === entry.actual
  const tracked = failures.filter(finding =>
    known.some(entry => matches(entry)(finding))
  )
  const stale = known
    .filter(entry => !failures.some(matches(entry)))
    .map(entry => ({
      route: entry.route,
      rule: 'stale-known-defect',
      actual: `${entry.rule}: ${entry.actual} no longer fails; delete its entry (${entry.issue})`,
    }))
  return {
    failures: [
      ...failures.filter(finding => !tracked.includes(finding)),
      ...stale,
    ],
    warnings: tracked.map(finding => ({
      ...finding,
      actual: `${finding.actual} (known defect, ${
        known.find(entry => matches(entry)(finding)).issue
      })`,
    })),
  }
}

/* ------------------------------------------------------------------------
 * Internal linking (#846). `pageLinks` reads one page's links; `auditLinks`
 * judges the whole site's link graph at once.
 * --------------------------------------------------------------------- */

/** Entry kinds that must be linked into and must link out. */
const LINKED_KINDS = new Set(['compare', 'features', 'guides', 'docs'])
/** Kinds that fail as orphans: collection entries and single pages. */
const ORPHAN_KINDS = new Set([...LINKED_KINDS, 'pages'])
const CONTENT_KINDS = new Set([...ORPHAN_KINDS, 'blog'])
export const MIN_BODY_LINKS = 2
export const MAX_CLICK_DEPTH = 3
const VAGUE_ANCHORS = new Set(['click here', 'read more', 'here', 'this', 'link'])

/**
 * One page's internal page links, as `{ path, text }`:
 * - `all`: every internal link on the page, header and footer included;
 * - `body`: links inside `<main>`/`<article>` but outside any header, footer
 *   or nav (the hub, an index, a related block or the page's own text);
 * - `content`: links inside the markdown body (`[data-content-body]`).
 * Fragment-only hrefs and external links are dropped.
 */
export function pageLinks(html, siteUrl) {
  const root = parse(html)
  /** @type {Record<'all' | 'body' | 'content', { path: string, text: string }[]>} */
  const links = { all: [], body: [], content: [] }
  for (const anchor of root.querySelectorAll('a[href]')) {
    const href = anchor.getAttribute('href').trim()
    if (href.startsWith('#')) continue
    const path = internalPath(href, siteUrl)
    if (path === null) continue
    const link = {
      path: trimSlash(path),
      text: text(anchor) || anchor.getAttribute('aria-label') || '',
    }
    links.all.push(link)
    if (
      anchor.closest('main, article') &&
      !anchor.closest('header, footer, nav')
    ) {
      links.body.push(link)
    }
    if (anchor.closest('[data-content-body]')) links.content.push(link)
  }
  return links
}

function median(values) {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2
}

/**
 * The link-graph rules over every audited page. `pages`: `{ route, kind,
 * links }` with `kind` one of `static`, `blog`, `pages` or a collection;
 * `redirects`: `{ source, destination }` from content frontmatter.
 * Findings carry their `route`.
 */
export function auditLinks(pages, redirects) {
  const failures = []
  const warnings = []
  const routes = new Set(pages.map(page => page.route))
  const sources = new Map(redirects.map(r => [r.source, r.destination]))
  const inbound = new Map(pages.map(page => [page.route, new Set()]))

  for (const page of pages) {
    for (const { path } of page.links.body) {
      if (path !== page.route && inbound.has(path)) {
        inbound.get(path).add(page.route)
      }
    }
  }

  let deadEnds = 0
  let orphans = 0
  for (const page of pages) {
    const { route, kind } = page
    const from = inbound.get(route)

    if (ORPHAN_KINDS.has(kind) && from.size === 0) {
      orphans += 1
      failures.push({
        route,
        rule: 'orphan',
        actual: 'no inbound link from another page body, related block, index or the hub',
      })
    } else if (CONTENT_KINDS.has(kind) && from.size === 1) {
      warnings.push({
        route,
        rule: 'inbound',
        actual: `1 inbound body link (from ${[...from][0]})`,
      })
    }

    if (LINKED_KINDS.has(kind) || kind === 'blog') {
      const out = new Set(
        page.links.content
          .map(link => link.path)
          .filter(path => path !== route && routes.has(path))
      )
      if (out.size < MIN_BODY_LINKS) {
        const finding = {
          route,
          rule: 'dead-end',
          actual: `${out.size} body link(s) to other pages (need ${MIN_BODY_LINKS})`,
        }
        if (kind === 'blog') {
          warnings.push(finding)
        } else {
          deadEnds += 1
          failures.push(finding)
        }
      }
    }

    for (const { path, text: anchor } of page.links.all) {
      if (sources.has(path)) {
        failures.push({
          route,
          rule: 'link-to-redirect',
          actual: `${path} redirects; link ${sources.get(path)} instead`,
        })
      }
      if (VAGUE_ANCHORS.has(anchor.trim().toLowerCase())) {
        warnings.push({
          route,
          rule: 'anchor-text',
          actual: `"${anchor.trim()}" → ${path}`,
        })
      }
    }
  }

  for (const { source, destination } of redirects) {
    if (sources.has(destination)) {
      const seen = new Set([source])
      let next = destination
      while (sources.has(next) && !seen.has(next)) {
        seen.add(next)
        next = sources.get(next)
      }
      failures.push({
        route: source,
        rule: seen.has(next) ? 'redirect-loop' : 'redirect-chain',
        actual: `${source} → ${destination}, which itself redirects`,
      })
    } else if (!routes.has(destination)) {
      failures.push({
        route: source,
        rule: 'redirect-target',
        actual: `${destination} is not a sitemap URL`,
      })
    }
  }

  // Breadth-first from home over every link, header and footer included.
  const depth = new Map([['/', 0]])
  const queue = routes.has('/') ? ['/'] : []
  const byRoute = new Map(pages.map(page => [page.route, page]))
  while (queue.length > 0) {
    const route = queue.shift()
    for (const { path } of byRoute.get(route).links.all) {
      if (routes.has(path) && !depth.has(path)) {
        depth.set(path, depth.get(route) + 1)
        queue.push(path)
      }
    }
  }
  for (const page of pages) {
    if (!CONTENT_KINDS.has(page.kind)) continue
    const clicks = depth.get(page.route)
    if (clicks === undefined || clicks > MAX_CLICK_DEPTH) {
      warnings.push({
        route: page.route,
        rule: 'click-depth',
        actual:
          clicks === undefined
            ? 'unreachable from /'
            : `${clicks} clicks from / (over ${MAX_CLICK_DEPTH})`,
      })
    }
  }

  return {
    failures,
    warnings,
    summary: {
      pages: pages.length,
      links: pages.reduce((sum, page) => sum + page.links.all.length, 0),
      orphans,
      deadEnds,
      medianInbound: median(pages.map(page => inbound.get(page.route).size)),
    },
  }
}
