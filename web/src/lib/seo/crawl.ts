import type { Entry } from '../content.ts'
import { COLLECTIONS } from '../content.ts'
import { markdownPath, PAGE_TWINS } from './markdown-negotiation.ts'
import {
  absoluteUrl,
  type PublicPage,
  SITE_NAME,
  SITE_SUMMARY,
  SITE_URL,
} from './routes.ts'

/**
 * An entry's markdown twin (re-exported by `resources.ts`; it lives here so
 * the `.mjs` scripts that load this file never reach `resources.ts`, whose
 * imports carry no `.ts`): its body under a `# Title` line, with the TL;DR
 * above it and the FAQ below it when the frontmatter has them.
 */
export function articleMarkdown(article: Entry): string {
  return [
    `# ${article.title}`,
    '',
    ...(article.tldr ? [`> **TL;DR** ${article.tldr}`, ''] : []),
    article.body,
    ...(article.faq.length > 0
      ? [
          '',
          '## Frequently asked questions',
          ...article.faq.flatMap(({ q, a }) => ['', `### ${q}`, '', a]),
        ]
      : []),
    '',
  ].join('\n')
}

export interface SitemapEntry {
  readonly url: string
  readonly lastModified: string
}

/**
 * Registry pages, then every published entry (posts, collections, single
 * pages); every date is hand-written or frontmatter. Markdown twins stay out.
 */
export function buildSitemap(
  pages: readonly PublicPage[],
  entries: readonly Entry[]
): SitemapEntry[] {
  return [
    ...pages.map(page => ({
      url: absoluteUrl(page.path),
      lastModified: page.lastModified,
    })),
    ...entries.map(entry => ({
      url: absoluteUrl(entry.path),
      lastModified: entry.updated,
    })),
  ]
}

/** Pages an agent may skip: llmstxt.org's `## Optional` section (#954). */
const LLMS_OPTIONAL: ReadonlySet<string> = new Set(['/privacy', '/terms'])

/** The content pages the "For agents" section links, in this order. */
const AGENT_PAGES: readonly string[] = []

const md = (path: string) => absoluteUrl(markdownPath(path))

/**
 * When an agent should reach for Gitsu, how to reach it, and what it does not
 * do (#954, shaped after resend.com/llms.txt). Every claim traces to a repo
 * file or a content page; the PR that added it lists claim → source.
 */
const WHEN_TO_USE = [
  '## When to use Skilltopia',
  '',
  'Skilltopia finds skills from the open catalog and installs them into Claude Code, Codex, Cursor, Copilot and 70+ other agents, per provider or per project. It is free and open source.',
  '',
  'How to get Skilltopia: download it from https://github.com/sahildave/skilltopia/releases.',
  '',
]

type LlmsLink = { title: string; url: string; summary: string }
type LlmsSection = { name: string; links: LlmsLink[]; entries: Entry[] }

/**
 * The page sections of `llms.txt`, in order: registry and single pages, each
 * collection, the blog. `entries` is the content each section carries, which
 * `llms-full.txt` concatenates in the same order.
 */
function pageSections(
  pages: readonly PublicPage[],
  entries: readonly Entry[]
): LlmsSection[] {
  const twins = new Set(Object.keys(PAGE_TWINS))
  const pageUrl = (path: string) =>
    twins.has(path) ? md(path) : absoluteUrl(path)
  const ofKind = (kind: Entry['kind']) =>
    entries.filter(entry => entry.kind === kind)
  const entryLink = (entry: Entry) => ({
    title: entry.title,
    url: md(entry.path),
    summary: entry.description,
  })
  const listed = pages.filter(page => page.inLlms)
  const singles = ofKind('pages')

  return [
    {
      name: 'Pages',
      links: [
        ...listed
          .filter(page => !LLMS_OPTIONAL.has(page.path))
          .map(page => ({
            title: page.title,
            url: pageUrl(page.path),
            summary: page.description,
          })),
        ...singles.map(entryLink),
      ],
      entries: singles,
    },
    ...COLLECTIONS.map(collection => ({
      name: collection.name,
      links: ofKind(collection.kind).map(entryLink),
      entries: ofKind(collection.kind),
    })),
    {
      name: 'Blog',
      links: ofKind('blog').map(entryLink),
      entries: ofKind('blog'),
    },
    {
      name: 'Optional',
      links: listed
        .filter(page => LLMS_OPTIONAL.has(page.path))
        .map(page => ({
          title: page.title,
          url: pageUrl(page.path),
          summary: page.description,
        })),
      entries: [],
    },
  ]
}

const linkLine = ({ title, url, summary }: LlmsLink) =>
  `- [${title}](${url}): ${summary}`

/**
 * The `llms.txt` body: https://llmstxt.org — title, summary, when to use
 * Gitsu, how an agent reaches it, then link sections: the site's pages
 * (registry and single pages), each collection, the blog, and the pages an
 * agent may skip. Every link with a markdown copy points at it. A section
 * with no entries is left out.
 */
export function buildLlmsTxt(
  pages: readonly PublicPage[],
  entries: readonly Entry[]
): string {
  const section = (name: string, lines: string[]) =>
    lines.length > 0 ? [`## ${name}`, '', ...lines, ''] : []
  const agentLinks = AGENT_PAGES.flatMap(path => {
    const entry = entries.find(candidate => candidate.path === path)
    return entry
      ? [linkLine({ title: entry.title, url: md(path), summary: entry.description })]
      : []
  })

  return [
    `# ${SITE_NAME}`,
    '',
    `> ${SITE_SUMMARY}`,
    '',
    ...WHEN_TO_USE,
    '## For agents',
    '',
    'A link ending in `.md` is the markdown copy of its page: append `.md` to a page URL (home is `/index.md`). Every content page in one file: ' +
      `${absoluteUrl(LLMS_FULL_PATH)}`,
    '',
    ...agentLinks,
    '',
    ...pageSections(pages, entries).flatMap(({ name, links }) =>
      section(name, links.map(linkLine))
    ),
  ].join('\n')
}

export const LLMS_FULL_PATH = '/llms-full.txt'

/**
 * `llms-full.txt` (#954): every content page's markdown, in `llms.txt`'s page
 * order, each under its own source URL. Registry pages carry no body of their
 * own here; their content is the entries they list.
 */
export function buildLlmsFullTxt(
  pages: readonly PublicPage[],
  entries: readonly Entry[]
): string {
  const bodies = pageSections(pages, entries).flatMap(section =>
    section.entries.map(entry =>
      [`Source: ${absoluteUrl(entry.path)}`, '', articleMarkdown(entry)].join(
        '\n'
      )
    )
  )
  return [
    `# ${SITE_NAME}: full content`,
    '',
    `> ${SITE_SUMMARY} This file is every content page on ${SITE_URL}, as markdown; the index is ${absoluteUrl('/llms.txt')}.`,
    '',
    ...bodies.flatMap(body => ['---', '', body]),
  ].join('\n')
}
