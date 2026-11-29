import fs from 'node:fs'
import path from 'node:path'

import { parse as parseYaml } from 'yaml'

export type ArticleHeading = {
  id: string
  level: 2 | 3
  text: string
}

/** Where an entry lives: the blog, a collection, or a single page. */
export type EntryKind =
  | 'blog'
  | 'compare'
  | 'features'
  | 'guides'
  | 'docs'
  | 'pages'

export type FaqItem = { q: string; a: string }

/**
 * One markdown file from `articles/` or `content/<collection>/`. Collections
 * (#846) share the blog's loader, so every field below exists on every kind.
 */
export type Article = {
  kind: EntryKind
  /** Site path: `/blog/<slug>`, `/<collection>/<slug>`, or `/<slug>` for a single page. */
  path: string
  /** The source file relative to `landing/`, the name every error reports. */
  file: string
  slug: string
  title: string
  description: string
  date: string
  formattedDate: string
  /** ISO date of the last edit; `date` when the frontmatter has no `updated`. */
  updated: string
  category: string
  author: string
  /** Share-image override, a site path or absolute URL. */
  image?: string
  tags: string[]
  draft: boolean
  /** Absolute canonical URL override. */
  canonical?: string
  readTime: number
  /** Body words, frontmatter and code blocks excluded (the content lint's floor). */
  wordCount: number
  body: string
  headings: ArticleHeading[]
  /** The search phrase the page is written for. */
  keyword?: string
  /** The short answer shown in the TL;DR box. */
  tldr?: string
  faq: FaqItem[]
  /** Repo paths (from the repo root) or URLs the page's claims come from. */
  sources: string[]
  /** ISO date the claims were last checked against their sources. */
  lastChecked?: string
  /** `collection/slug` references to sibling pages. */
  related: string[]
  /** One sentence: what this page has that no other page on the web has. */
  firstHand?: string
  /** Old paths that permanently redirect here. */
  redirectFrom: string[]
}

const ARTICLES_DIRECTORY = path.join(process.cwd(), 'articles')
const FRONTMATTER_PATTERN = /^---\s*\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)/

type Frontmatter = Record<string, unknown>

function parseFrontmatter(source: string, file: string) {
  const match = source.match(FRONTMATTER_PATTERN)

  if (!match) {
    return { fields: {} as Frontmatter, body: source.trim() }
  }

  let parsed: unknown
  try {
    parsed = parseYaml(match[1])
  } catch (error) {
    throw new Error(`Invalid frontmatter in ${file}`, {
      cause: error,
    })
  }

  const fields =
    parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Frontmatter)
      : {}

  return { fields, body: source.slice(match[0].length).trim() }
}

/** A non-empty string field, or `undefined` for blank, missing or non-text. */
function text(value: unknown) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? undefined
      : value.toISOString().slice(0, 10)
  }

  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function list(value: unknown) {
  const items = Array.isArray(value) ? value : [value]
  return items.map(text).filter((item): item is string => item !== undefined)
}

function plainText(value: string) {
  return value
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function slugify(value: string) {
  const slug = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  return slug || 'section'
}

export function getArticleHeadings(body: string): ArticleHeading[] {
  const headings: ArticleHeading[] = []
  const usedIds = new Map<string, number>()
  let fenceMarker: '`' | '~' | null = null
  const lines = body.split(/\r?\n/)

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    const fence = line.match(/^\s*(`{3,}|~{3,})/)

    if (fence) {
      const marker = fence[1][0] as '`' | '~'
      fenceMarker =
        fenceMarker === null
          ? marker
          : fenceMarker === marker
            ? null
            : fenceMarker
      continue
    }

    if (fenceMarker !== null) {
      continue
    }

    const match = line.match(/^(#{1,3})\s+(.+?)\s*#*\s*$/)
    const setext =
      index < lines.length - 1 &&
      !/^\s*(?:[-*+]|>|#|\d+\.)\s/.test(line) &&
      lines[index + 1].match(/^\s*(=+|-+)\s*$/)

    if (!match && !setext) {
      continue
    }

    const text = plainText(match ? match[2] : line)
    const baseId = slugify(text)
    const occurrence = usedIds.get(baseId) ?? 0
    const id = occurrence === 0 ? baseId : `${baseId}-${occurrence + 1}`

    usedIds.set(baseId, occurrence + 1)
    headings.push({
      id,
      level: match ? (match[1].length === 3 ? 3 : 2) : 2,
      text,
    })

    if (setext) {
      index += 1
    }
  }

  return headings
}

function getFallbackDescription(body: string) {
  const paragraph = body
    .split(/\n\s*\n/)
    .map(block => block.trim())
    .find(
      block =>
        block &&
        !block.startsWith('#') &&
        !block.startsWith('>') &&
        !block.startsWith('```') &&
        !block.startsWith('-') &&
        !block.startsWith('*') &&
        !/^\d+\.\s/.test(block)
    )

  const description = plainText(
    paragraph ?? 'A practical note from the Skilltopia team.'
  )
  return description.length > 160
    ? `${description.slice(0, 157).trimEnd()}…`
    : description
}

function getIsoDate(value: string | undefined, fallback: Date) {
  const timestamp = value ? Date.parse(value) : Number.NaN
  return Number.isNaN(timestamp)
    ? fallback.toISOString().slice(0, 10)
    : new Date(timestamp).toISOString().slice(0, 10)
}

function getReadTime(body: string) {
  const words = body.split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.ceil(words / 200))
}

/** Words of prose: fenced code blocks, HTML comments and link targets dropped. */
export function countWords(body: string): number {
  const prose = body
    .replace(/^(\s*)(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1\2[^\n]*$/gm, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
  return plainText(prose)
    .split(' ')
    .filter(word => /[\p{L}\p{N}]/u.test(word)).length
}

function formatDate(isoDate: string) {
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T00:00:00Z`))
}

function entryPath(kind: EntryKind, slug: string) {
  if (kind === 'pages') return `/${slug}`
  return `/${kind}/${slug}`
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const SITE_PATH = /^\/[^\s?#]*$/

/**
 * The #846 fields, shape-checked. A wrong shape throws naming the file and the
 * field, so a bad frontmatter fails the build instead of rendering half a page.
 */
function contentFields(fields: Frontmatter, file: string) {
  const refuse = (field: string, want: string): never => {
    throw new Error(`Invalid frontmatter in ${file}: ${field} must be ${want}`)
  }
  const optionalText = (field: string) => {
    const value = fields[field]
    if (value === undefined || value === null) return undefined
    if (typeof value !== 'string' || !value.trim()) {
      return refuse(field, 'a non-empty string')
    }
    return value.trim()
  }
  const textList = (field: string, want: string, pattern?: RegExp) => {
    const value = fields[field]
    if (value === undefined || value === null) return []
    if (!Array.isArray(value)) return refuse(field, `a list of ${want}`)
    return value.map(item => {
      if (
        typeof item !== 'string' ||
        !item.trim() ||
        (pattern && !pattern.test(item.trim()))
      ) {
        return refuse(field, `a list of ${want}`)
      }
      return item.trim()
    })
  }

  const faqValue = fields.faq
  let faq: FaqItem[] = []
  if (faqValue !== undefined && faqValue !== null) {
    if (!Array.isArray(faqValue)) refuse('faq', 'a list of {q, a}')
    faq = (faqValue as unknown[]).map(item => {
      const pair = item as Record<string, unknown> | null
      if (
        !pair ||
        typeof pair !== 'object' ||
        typeof pair.q !== 'string' ||
        typeof pair.a !== 'string' ||
        !pair.q.trim() ||
        !pair.a.trim()
      ) {
        return refuse('faq', 'a list of {q, a}')
      }
      return { q: pair.q.trim(), a: pair.a.trim() }
    })
  }

  const checked = fields.lastChecked
  let lastChecked: string | undefined
  if (checked instanceof Date && !Number.isNaN(checked.getTime())) {
    lastChecked = checked.toISOString().slice(0, 10)
  } else if (checked !== undefined && checked !== null) {
    if (typeof checked !== 'string' || !ISO_DATE.test(checked.trim())) {
      refuse('lastChecked', 'a YYYY-MM-DD date')
    }
    lastChecked = (checked as string).trim()
  }

  return {
    keyword: optionalText('keyword'),
    tldr: optionalText('tldr'),
    faq,
    sources: textList('sources', 'strings'),
    lastChecked,
    related: textList(
      'related',
      'collection/slug references',
      /^[a-z]+\/[a-z0-9][a-z0-9-]*$/
    ),
    firstHand: optionalText('firstHand'),
    redirectFrom: textList('redirectFrom', 'site paths', SITE_PATH).map(
      source => (source.length > 1 ? source.replace(/\/+$/, '') : source)
    ),
  }
}

/**
 * One entry from its markdown source; `fallbackDate` stands in for a missing
 * or unreadable `date`. `kind` defaults to the blog, whose file is
 * `articles/<slug>.md`.
 */
export function parseArticle(
  slug: string,
  source: string,
  fallbackDate: Date,
  {
    kind = 'blog',
    file = kind === 'blog'
      ? `articles/${slug}.md`
      : `content/${kind}/${slug}.md`,
  }: { kind?: EntryKind; file?: string } = {}
): Article {
  const { fields, body } = parseFrontmatter(source, file)
  const date = getIsoDate(text(fields.date), fallbackDate)
  const updated = text(fields.updated)

  return {
    kind,
    path: entryPath(kind, slug),
    file,
    slug,
    title: text(fields.title) ?? slug.replace(/-/g, ' '),
    description: text(fields.description) ?? getFallbackDescription(body),
    date,
    formattedDate: formatDate(date),
    updated: updated ? getIsoDate(updated, new Date(`${date}T00:00:00Z`)) : date,
    category: text(fields.category) ?? 'Field notes',
    author: text(fields.author) ?? 'Skilltopia team',
    image: text(fields.image),
    tags: list(fields.tags),
    draft: fields.draft === true,
    canonical: text(fields.canonical),
    readTime: getReadTime(body),
    wordCount: countWords(body),
    body,
    headings: getArticleHeadings(body),
    ...contentFields(fields, file),
  }
}

function readArticle(
  directory: string,
  filename: string,
  kind: EntryKind
): Article {
  const filePath = path.join(directory, filename)

  return parseArticle(
    filename.replace(/\.md$/i, ''),
    fs.readFileSync(filePath, 'utf8'),
    fs.statSync(filePath).mtime,
    {
      kind,
      file: `${kind === 'blog' ? 'articles' : `content/${kind}`}/${filename}`,
    }
  )
}

/**
 * Every published entry in one directory, newest first. Drafts never leave
 * this module. The blog's `articles/` and each `content/<collection>/` read
 * through here.
 */
export function readEntries(directory: string, kind: EntryKind): Article[] {
  if (!fs.existsSync(directory)) {
    return []
  }

  return fs
    .readdirSync(directory, { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.toLowerCase().endsWith('.md'))
    .map(entry => readArticle(directory, entry.name, kind))
    .filter(article => !article.draft)
    .sort(
      (left, right) =>
        right.date.localeCompare(left.date) ||
        left.title.localeCompare(right.title)
    )
}

/** Every published blog post, newest first. */
export function getArticles(directory = ARTICLES_DIRECTORY): Article[] {
  return readEntries(directory, 'blog')
}

export function getArticleBySlug(slug: string, directory = ARTICLES_DIRECTORY) {
  return getArticles(directory).find(article => article.slug === slug)
}
