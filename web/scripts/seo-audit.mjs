/**
 * SEO audit of the built Astro site (Astro kit: github-projects
 * landing/scripts/seo-audit.mjs, reading Astro's `dist/client/<base>/` in place
 * of `.next/server/app`). Runs after `astro build`, reads the prerendered HTML
 * for every URL in the built sitemap, and prints `route: rule: actual` per
 * finding. Any failure exits 1; warnings print and pass. The audit reports — it
 * never fixes a page.
 */
import fs from 'node:fs'
import path from 'node:path'

import { getAllEntries } from '../src/lib/content.ts'
import { collectRedirects } from '../src/lib/redirects.ts'
import { buildMarkdownTwins } from '../src/lib/seo/markdown-negotiation.ts'
import { absoluteUrl, PAGES, SITE_URL } from '../src/lib/seo/routes.ts'
import {
  applyKnownDefects,
  auditLinks,
  auditLlms,
  auditPage,
  auditSitemap,
  auditUniqueness,
  pageLinks,
  sitemapLocations,
} from './seo-audit-rules.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const BASE_PATH = new URL(SITE_URL).pathname.replace(/\/+$/, '')
/** What the Worker serves at `${BASE_PATH}/`: Astro writes `dist/client/<base>/`. */
const OUTPUT = path.join(ROOT, 'dist', 'client', BASE_PATH.slice(1))
const LEGAL_ROUTES = new Set(['/privacy', '/terms'])

/**
 * Failures a ticket tracks. Each prints on every build; each fails the build
 * again the moment it stops firing. Add one only with an open issue.
 */
const KNOWN_DEFECTS = []

/** Every file under `dir`, as a site path (`/guides/x.md`). */
function sitePaths(dir) {
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => `/${path.relative(dir, path.join(entry.parentPath, entry.name))}`.split(path.sep).join('/'))
}

/** A sitemap URL's route, base path stripped: `${SITE_URL}/guides/x` → `/guides/x`. */
function routeOf(url) {
  const pathname = new URL(url).pathname.replace(/(.)\/$/, '$1')
  if (pathname === BASE_PATH) return '/'
  return pathname.startsWith(`${BASE_PATH}/`) ? pathname.slice(BASE_PATH.length) : pathname
}

function builtFile(route) {
  const file = path.join(OUTPUT, route)
  return fs.existsSync(file) && fs.statSync(file).isFile() ? fs.readFileSync(file, 'utf8') : null
}

/**
 * The site's on-demand routes (`export const prerender = false`) with no
 * dynamic segment: `/checkout`, `/account`, `/download/mac`. Links to them are
 * real even though no HTML for them is built.
 */
function onDemandRoutes(dir) {
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile() && /\.(astro|ts)$/.test(entry.name) && !entry.name.endsWith('.test.ts'))
    .map(entry => path.join(entry.parentPath, entry.name))
    .filter(file => !file.includes('[') && /export const prerender = false/.test(fs.readFileSync(file, 'utf8')))
    .map(file => `/${path.relative(dir, file)}`.split(path.sep).join('/').replace(/\.(astro|ts)$/, '').replace(/\/index$/, '') || '/')
}

/** `build.format: 'directory'`: `/x` is `x/index.html`, home is `index.html`. */
const prerenderedHtml = route => builtFile(route === '/' ? '/index.html' : `${route}/index.html`)

const sitemapXml = builtFile('/sitemap.xml')
if (sitemapXml === null) {
  console.error(`seo-audit: no built sitemap at ${path.join(OUTPUT, 'sitemap.xml')}; run astro build first`)
  process.exit(1)
}

const entries = getAllEntries({
  root: path.join(ROOT, 'content'),
  articles: path.join(ROOT, 'articles'),
})
const kindOf = new Map([
  ...PAGES.map(page => [page.path, 'static']),
  ...entries.map(entry => [entry.path, entry.kind]),
])
const redirects = collectRedirects(
  entries,
  PAGES.map(page => page.path)
)
const sitemapUrls = sitemapLocations(sitemapXml)
const canonicalOverrides = new Map(entries.filter(entry => entry.canonical).map(entry => [entry.path, entry.canonical]))
const pagePaths = new Set(sitemapUrls.map(routeOf))
// Everything the Worker serves as a static asset: public/, Astro's /_astro/
// bundles, the share images, markdown twins and crawl files.
const files = new Set(sitePaths(OUTPUT))
// Prerendered pages outside the sitemap (noindex: /licenses, /account/deleted)
// and the on-demand routes are link targets too.
for (const file of [...files]) if (file.endsWith('/index.html')) files.add(file.slice(0, -'/index.html'.length) || '/')
for (const route of onDemandRoutes(path.join(ROOT, 'src', 'pages'))) files.add(route)

const failures = auditSitemap(sitemapUrls, [
  ...PAGES.map(page => absoluteUrl(page.path)),
  ...entries.map(entry => absoluteUrl(entry.path)),
]).map(finding => ({ route: '/sitemap.xml', ...finding }))
const warnings = []
const audited = []
const linkPages = []

for (const url of sitemapUrls) {
  const route = routeOf(url)
  const html = prerenderedHtml(route)
  if (html === null) {
    failures.push({ route, rule: 'not-prerendered', actual: `no HTML under ${path.relative(ROOT, OUTPUT)}` })
    continue
  }
  const result = auditPage(html, {
    siteUrl: SITE_URL,
    expectedCanonical: canonicalOverrides.get(route) ?? absoluteUrl(route),
    pagePaths,
    files,
    legal: LEGAL_ROUTES.has(route),
  })
  failures.push(...result.failures.map(finding => ({ route, ...finding })))
  warnings.push(...result.warnings.map(finding => ({ route, ...finding })))
  audited.push({ route, title: result.title, description: result.description })
  linkPages.push({ route, kind: kindOf.get(route) ?? 'static', links: pageLinks(html, SITE_URL) })
}
failures.push(...auditUniqueness(audited))

// The agent layer: llms.txt's sections and `.md` links against the built
// twins, and llms-full.txt against the published entries.
const builtBody = route => builtFile(route) ?? ''
const twins = buildMarkdownTwins(entries)
failures.push(
  ...auditLlms({
    llmsTxt: builtBody('/llms.txt'),
    llmsFull: builtBody('/llms-full.txt'),
    pages: entries.map(entry => ({ url: absoluteUrl(entry.path), title: entry.title })),
    siteUrl: SITE_URL,
    hasMarkdown: mdPath => {
      const page = mdPath === '/index.md' ? '/' : mdPath.slice(0, -3)
      return Object.hasOwn(twins, page) && builtBody(mdPath).length > 0
    },
  })
)

const links = auditLinks(linkPages, redirects)
failures.push(...links.failures)
warnings.push(...links.warnings)

const known = applyKnownDefects(failures, KNOWN_DEFECTS)
failures.splice(0, failures.length, ...known.failures)
warnings.push(...known.warnings)

for (const { route, rule, actual } of warnings) console.warn(`warn  ${route}: ${rule}: ${actual}`)
for (const { route, rule, actual } of failures) console.error(`FAIL  ${route}: ${rule}: ${actual}`)
console.log(
  `seo-audit: ${audited.length}/${sitemapUrls.length} pages audited, ` +
    `${failures.length} failure(s), ${warnings.length} warning(s)`
)
const { summary } = links
console.log(
  `seo-audit links: ${summary.pages} pages, ${summary.links} links, ` +
    `${summary.orphans} orphans, ${summary.deadEnds} dead ends, ` +
    `median inbound ${summary.medianInbound}`
)
process.exit(failures.length > 0 ? 1 : 0)
