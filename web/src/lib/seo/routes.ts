/**
 * The one list of the Public Website's non-post pages (#842). The sitemap,
 * `llms.txt`, breadcrumbs and every page's metadata read it; blog posts join
 * them through `getArticles()`, so a post the loader drops disappears from
 * every crawl file at once.
 */

/** Path-hosted at coduo.co/skilltopia: www, because apps and crawlers must not hit the bare-host 308. */
export const SITE_URL = 'https://www.coduo.co/skilltopia'
/** `/skilltopia`: every href and asset under the site carries it. */
export const BASE_PATH = new URL(SITE_URL).pathname.replace(/\/+$/, '')
export const SITE_NAME = 'Skilltopia'

/** The one-line answer to "what is Skilltopia", reused by `llms.txt` and JSON-LD. */
export const SITE_SUMMARY =
  'Skilltopia finds skills from the open catalog and installs them into Claude Code, Codex, Cursor, Copilot and 70+ other agents, per provider or per project.'

export type PagePath = '/' | '/blog' | '/resources' | '/privacy'

/**
 * Answer-engine crawlers, named one by one in `robots.txt` so a later blanket
 * rule can never shut them out by accident; `seo:live` checks each reaches `/`.
 */
export const AI_AGENTS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'PerplexityBot',
  'Google-Extended',
] as const

export interface PublicPage {
  readonly path: PagePath
  /** Full `<title>`, 10–60 characters. */
  readonly title: string
  /** Meta description, 70–160 characters. */
  readonly description: string
  /** The short name a breadcrumb trail shows. */
  readonly name: string
  /** The page one step up the breadcrumb trail; `null` for home. */
  readonly parent: PagePath | null
  readonly inLlms: boolean
  /** ISO date of the last content change. Written by hand, never file mtime. */
  readonly lastModified: string
}

export const PAGES: readonly PublicPage[] = [
  page('/', 'Skilltopia: explore, install & manage agent skills', 'Skilltopia finds skills from the open catalog and installs them into Claude Code, Codex, Cursor, Copilot and 70+ other agents, per provider or per project.', 'Home', null),
  page('/blog', 'Journal — Skilltopia', 'Practical notes on finding, trusting, and managing skills across AI coding agents.', 'Journal', '/'),
  page('/resources', 'Skilltopia resources: posts and notes', 'Every Skilltopia post and note in one place, from project-scoped skills to reading a skill before you trust it.', 'Resources', '/'),
  page('/privacy', 'Privacy Policy — Skilltopia', 'What this website collects with PostHog analytics, why, and how to opt out.', 'Privacy Policy', '/'),
]

/** One registry row; `lastModified` is the template's date until the product edits a page. */
function page(path: PagePath, title: string, description: string, name: string, parent: PagePath | null): PublicPage {
  return { path, title, description, name, parent, inLlms: true, lastModified: '2026-11-29' }
}

/** `SITE_URL` for home, `${SITE_URL}/terms` for the rest. */
export function absoluteUrl(path: string): string {
  return path === '/' ? SITE_URL : `${SITE_URL}${path}`
}

export function getPage(path: PagePath): PublicPage {
  const page = PAGES.find(candidate => candidate.path === path)
  if (!page) throw new Error(`No registered page at ${path}`)
  return page
}
