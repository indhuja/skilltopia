import type { Metadata } from './metadata'

import {
  COLLECTIONS,
  type Entry,
} from '../content'
import { buildMetadata, pageMetadata } from './metadata'
import { absoluteUrl, getPage, SITE_NAME } from './routes'
import { SHARE_IMAGE } from './share-image'

/*
 * SEO for the resources hub and every content entry under it (#843, #846):
 * per-page metadata, the RSS feed and the markdown twins. Posts
 * (`/blog/<slug>`) are one entry kind among the others here. Every function takes
 * the loader's published list, so a draft is absent here because the loader
 * never returns one.
 */

export const RSS_PATH = '/rss.xml'
export const RESOURCES_MARKDOWN_PATH = '/resources.md'

export function articlePath(article: Pick<Entry, 'path'>): string {
  return article.path
}

/** `<page>.md`, the URL the proxy serves from the entry's twin route. */
export function articleMarkdownPath(article: Pick<Entry, 'path'>): string {
  return `${articlePath(article)}.md`
}

/** The frontmatter `canonical` when set, else the entry's own URL. */
export function articleCanonical(
  article: Pick<Entry, 'path' | 'canonical'>
): string {
  return article.canonical ?? absoluteUrl(articlePath(article))
}

/**
 * A markdown twin's `Link` header: the HTML page is the canonical copy, so
 * search engines read the twin as its duplicate, not a competing page.
 */
export function canonicalLinkHeader(
  article: Pick<Entry, 'path' | 'canonical'>
): string {
  return `<${articleCanonical(article)}>; rel="canonical"`
}

/** The headers every markdown twin answers with. */
export function markdownTwinHeaders(
  article?: Pick<Entry, 'path' | 'canonical'>
): Record<string, string> {
  return {
    'Content-Type': 'text/markdown; charset=utf-8',
    // Next overwrites a proxy's `Vary` on page responses but not on route
    // handlers, so the twin sets its own.
    Vary: 'Accept',
    ...(article && { Link: canonicalLinkHeader(article) }),
  }
}

/** The frontmatter `image` when set, else the entry's `opengraph-image`. */
export function articleImageUrl(
  article: Pick<Entry, 'path' | 'image'>
): string {
  const image = article.image ?? `${articlePath(article)}/opengraph-image.png`
  return /^https?:\/\//.test(image) ? image : absoluteUrl(image)
}

const FEED_ALTERNATE = [{ url: RSS_PATH, title: `${SITE_NAME} resources` }]

export function resourcesMetadata(): Metadata {
  const metadata = pageMetadata('/resources')
  return {
    ...metadata,
    alternates: {
      ...metadata.alternates,
      types: {
        'application/rss+xml': FEED_ALTERNATE,
        'text/markdown': RESOURCES_MARKDOWN_PATH,
      },
    },
  }
}

/**
 * An entry's `Metadata`. Open Graph and Twitter omit `images` unless the
 * frontmatter overrides it: Next fills them from the route's
 * `opengraph-image` only when the page sets none, and a route without one
 * inherits the site's default image.
 */
export function articleMetadata(article: Entry): Metadata {
  const canonical = articleCanonical(article)
  const base = buildMetadata({
    path: articlePath(article),
    title: `${article.title} — ${article.kind === 'blog' ? 'Skilltopia blog' : SITE_NAME}`,
    description: article.description,
    type: 'article',
  })
  // A single page (#852) may have no `opengraph-image` route, and a page's
  // own `openGraph` replaces the layout's, so it names the site image; a route
  // file still wins (file-based metadata outranks this object).
  const image = article.image
    ? articleImageUrl(article)
    : article.kind === 'pages'
      ? absoluteUrl(SHARE_IMAGE.path)
      : articleImageUrl(article)

  return {
    title: base.title,
    description: base.description,
    alternates: {
      canonical,
      types: {
        'application/rss+xml': FEED_ALTERNATE,
        'text/markdown': articleMarkdownPath(article),
      },
    },
    openGraph: {
      siteName: SITE_NAME,
      type: 'article',
      url: canonical,
      title: article.title,
      description: article.description,
      publishedTime: `${article.date}T00:00:00.000Z`,
      modifiedTime: `${article.updated}T00:00:00.000Z`,
      authors: [article.author],
      tags: article.tags.length > 0 ? article.tags : [article.category],
      ...(image && { images: [{ url: image, alt: article.title }] }),
    },
    twitter: {
      card: 'summary_large_image',
      title: article.title,
      description: article.description,
      ...(image && { images: [image] }),
    },
  }
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** `2026-08-24` → `Mon, 24 Aug 2026 00:00:00 GMT`, RSS 2.0's RFC 822 date. */
function rfc822(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toUTCString()
}

/** The kinds the RSS feed carries: posts and guides (#846). */
export const RSS_KINDS: readonly Entry['kind'][] = ['blog', 'guides']

/**
 * RSS 2.0 for the published posts and guides, newest first. Tags become
 * `<category>` elements; they never get pages of their own.
 */
export function buildRss(entries: readonly Entry[]): string {
  const hub = getPage('/resources')
  const element = (name: string, value: string) =>
    `<${name}>${escapeXml(value)}</${name}>`
  const articles = entries
    .filter(entry => RSS_KINDS.includes(entry.kind))
    .sort(
      (left, right) =>
        right.date.localeCompare(left.date) ||
        left.title.localeCompare(right.title)
    )
  const items = articles.map(article => {
    const url = absoluteUrl(articlePath(article))
    return [
      '    <item>',
      `      ${element('title', article.title)}`,
      `      ${element('link', url)}`,
      `      <guid isPermaLink="true">${escapeXml(url)}</guid>`,
      `      ${element('pubDate', rfc822(article.date))}`,
      `      ${element('description', article.description)}`,
      ...article.tags.map(tag => `      ${element('category', tag)}`),
      '    </item>',
    ].join('\n')
  })
  const newest = articles
    .map(article => article.updated)
    .sort()
    .at(-1)

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    ${element('title', `${SITE_NAME} resources`)}`,
    `    ${element('link', absoluteUrl('/resources'))}`,
    `    ${element('description', hub.description)}`,
    '    <language>en</language>',
    ...(newest ? [`    ${element('lastBuildDate', rfc822(newest))}`] : []),
    `    <atom:link href="${escapeXml(absoluteUrl(RSS_PATH))}" rel="self" type="application/rss+xml"/>`,
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n')
}

export { articleMarkdown } from './crawl'

/** One linked markdown line per entry of `kind`, each pointing at its `.md` copy. */
function entryLines(entries: readonly Entry[], kind: Entry['kind']): string[] {
  return entries
    .filter(entry => entry.kind === kind)
    .map(
      entry =>
        `- [${entry.title}](${absoluteUrl(articleMarkdownPath(entry))}): ${entry.description}`
    )
}

/**
 * The hub's markdown twin: one linked line per published entry, grouped the
 * way the hub groups them. A section with no entries is left out.
 */
export function resourcesMarkdown(entries: readonly Entry[]): string {
  const hub = getPage('/resources')
  const section = (name: string, kind: Entry['kind']) => {
    const found = entryLines(entries, kind)
    return found.length > 0 ? [`## ${name}`, '', ...found, ''] : []
  }
  return [
    `# ${SITE_NAME} resources`,
    '',
    `> ${hub.description}`,
    '',
    ...COLLECTIONS.flatMap(collection =>
      section(collection.name, collection.kind)
    ),
    ...section('Posts', 'blog'),
  ].join('\n')
}

