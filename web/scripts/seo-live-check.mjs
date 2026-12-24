/**
 * Post-deploy SEO check, Astro kit (github-projects landing/scripts/
 * seo-live-check.mjs in Shareling's path-hosted form, Brain 11-path-hosted.md
 * "The live check"). What the build-time audit cannot see: status codes,
 * content types, the apex host, what the CDN does to crawlers. Run after each
 * deploy, from `web/`:
 *
 *   pnpm run seo:live            (https://www.coduo.co)
 *   pnpm run seo:live -- <base>  (a workers.dev preview, `wrangler dev`)
 *
 * Prints FAIL/warn lines and a summary; any failure exits 1.
 *
 * Left out against the Next kit, on purpose: robots.txt (coduo.co owns it),
 * `Accept: text/markdown` negotiation and the twins' `Link` header (Workers
 * static assets serve the prerendered `.md` files as they are; the
 * `<link rel="alternate">` in each page's head points agents at them).
 */
import { getAllEntries } from '../src/lib/content.ts'
import { siteRedirects } from '../src/lib/redirects.ts'
import { AI_AGENTS, SITE_URL } from '../src/lib/seo/routes.ts'
import { sitemapLocations } from './seo-audit-rules.mjs'

const BASE_PATH = new URL(SITE_URL).pathname.replace(/\/+$/, '')
const PRODUCTION = new URL(SITE_URL).origin
/** The apex: one 308 to www, path kept (coduo.co's Vercel domain setting). */
const APEX = PRODUCTION.replace('://www.', '://')
const TTFB_WARN_MS = 800

const argument = (process.argv[2] ?? PRODUCTION).replace(/\/+$/, '')
if (!/^https?:\/\//.test(argument)) {
  console.error('usage: pnpm run seo:live [-- <base-url>]')
  process.exit(2)
}
const base = BASE_PATH && argument.endsWith(BASE_PATH) ? argument.slice(0, -BASE_PATH.length) : argument
const site = `${base}${BASE_PATH}`

const failures = []
const warnings = []
let requests = 0
const fail = (subject, message) => failures.push(`${subject}: ${message}`)
const warn = (subject, message) => warnings.push(`${subject}: ${message}`)

async function get(url, { userAgent } = {}) {
  requests += 1
  return fetch(url, { headers: userAgent ? { 'User-Agent': userAgent } : {}, redirect: 'manual' })
}

/** `${SITE_URL}/x` → `<base>${BASE_PATH}/x`. */
const onBase = url => `${base}${new URL(url).pathname}${new URL(url).search}`
const contentType = response => response.headers.get('content-type') ?? ''
const attribute = (html, pattern) => html.match(pattern)?.[1]?.replace(/&amp;/g, '&')

for (const [path, type] of [
  ['/llms.txt', 'text/plain'],
  ['/llms-full.txt', 'text/plain'],
  ['/rss.xml', 'application/rss+xml'],
  ['/index.md', 'text/markdown'],
  ['/opengraph-image.png', 'image/png'],
]) {
  const response = await get(`${site}${path}`)
  if (response.status !== 200 || !contentType(response).startsWith(type)) {
    fail(path, `${response.status} ${contentType(response)} (want 200 ${type})`)
  } else if (path === '/llms.txt' && !(await response.text()).includes(SITE_URL)) {
    fail(path, `does not link ${SITE_URL}`)
  }
}

// Every sitemap URL answers 200 with no redirect and names itself as canonical.
const sitemap = await get(`${site}/sitemap.xml`)
const sitemapUrls = sitemap.status === 200 ? sitemapLocations(await sitemap.text()) : []
if (sitemap.status !== 200) fail('/sitemap.xml', `${sitemap.status}`)
const pageHtml = new Map()
for (const url of sitemapUrls) {
  const path = new URL(url).pathname
  const response = await get(onBase(url))
  if (response.status !== 200) {
    const location = response.headers.get('location')
    fail(path, `${response.status}${location ? ` → ${location}` : ''} (want 200, no redirect)`)
    continue
  }
  const html = await response.text()
  pageHtml.set(path, html)
  const canonical = attribute(html, /<link[^>]+rel="canonical"[^>]+href="([^"]+)"/)
  if (canonical !== url) fail(path, `canonical ${canonical ?? 'missing'} (want ${url})`)
}

// Content redirects land under the base path.
for (const { source, destination } of siteRedirects()) {
  const response = await get(`${site}${source}`)
  const location = response.headers.get('location')
  const target = location ? new URL(location, `${base}/`).pathname : null
  if (![301, 308].includes(response.status) || target !== `${BASE_PATH}${destination}`) {
    fail(`redirect ${source}`, `${response.status}${location ? ` → ${location}` : ''} (want one 308 to ${BASE_PATH}${destination})`)
  }
}

// Each content page: its markdown twin and its share image.
for (const entry of getAllEntries()) {
  if (!sitemapUrls.includes(`${SITE_URL}${entry.path}`)) continue
  const twin = await get(`${site}${entry.path}.md`)
  if (twin.status !== 200 || !contentType(twin).startsWith('text/markdown')) {
    fail(`${entry.path}.md`, `${twin.status} ${contentType(twin)} (want 200 text/markdown)`)
  }
  const image = attribute(pageHtml.get(`${BASE_PATH}${entry.path}`) ?? '', /<meta[^>]+property="og:image"[^>]+content="([^"]+)"/)
  if (!image) {
    fail(entry.path, 'no og:image')
  } else {
    const response = await get(image.startsWith(SITE_URL) ? onBase(image) : image)
    if (response.status !== 200 || !contentType(response).startsWith('image/')) {
      fail(entry.path, `share image ${image}: ${response.status} ${contentType(response)}`)
    }
  }
}

// AI crawlers reach the home page: a CDN or firewall rule that blocks bots shows here.
for (const agent of AI_AGENTS) {
  const response = await get(site, { userAgent: `Mozilla/5.0 (compatible; ${agent}/1.0)` })
  if (response.status !== 200) fail(`/ as ${agent}`, `${response.status} (want 200)`)
}

{
  const response = await get(`${site}?utm_source=seo-live`)
  if (response.status !== 200) fail('/?utm_source=seo-live', `${response.status} (want 200)`)
}

{
  const started = performance.now()
  const response = await get(site)
  const ttfb = Math.round(performance.now() - started)
  await response.arrayBuffer()
  if (ttfb > TTFB_WARN_MS) warn('/', `time to first byte ${ttfb} ms (over ${TTFB_WARN_MS})`)
}

// Production only: the apex answers one 308 to www, path kept. Apps and
// allow-lists use www because URLSession drops Authorization across this hop.
if (base === PRODUCTION) {
  const probe = `${BASE_PATH}/privacy?from=seo-live`
  const apex = await get(`${APEX}${probe}`)
  const location = apex.headers.get('location')
  if (![301, 307, 308].includes(apex.status) || location !== `${PRODUCTION}${probe}`) {
    fail(APEX, `${apex.status} → ${location ?? 'none'} (want one redirect to ${PRODUCTION}${probe}, path kept)`)
  } else if (apex.status !== 308) {
    warn(APEX, `${apex.status} to www (want 308, a permanent redirect)`)
  }
}

for (const line of warnings) console.warn(`warn  ${line}`)
for (const line of failures) console.error(`FAIL  ${line}`)
console.log(`seo-live: ${site}: ${requests} requests, ${failures.length} failure(s), ${warnings.length} warning(s)`)
process.exit(failures.length > 0 ? 1 : 0)
