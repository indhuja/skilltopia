import path from 'node:path'

import {
  type Article,
  type EntryKind,
  getArticles,
  readEntries,
} from './articles.ts'

/*
 * Content collections (#846). Each `content/<collection>/*.md` file is a page
 * at `/<collection>/<slug>`, and each `content/pages/<slug>.md` a page at
 * `/<slug>`. The blog stays in `articles/`. Adding a file is the whole job:
 * the route, sitemap, `llms.txt`, markdown twin, breadcrumbs, redirects and
 * lint all read this module.
 *
 * Imports carry `.ts` so the build scripts (`scripts/*.mjs`) can load this
 * file under Node's type stripping.
 */

/** A page from any markdown source; the loader's `Article` under its general name. */
export type Entry = Article

export type Collection = 'compare' | 'features' | 'guides' | 'docs'

export interface CollectionInfo {
  readonly kind: Collection
  /** The index page, `/<collection>`. */
  readonly path: `/${Collection}`
  /** Section name on the hub and in `llms.txt`. */
  readonly name: string
  /** The share-image label and `Article` section. */
  readonly label: string
}

/** Skilltopia has no content collections, only the blog. */
export const COLLECTIONS: readonly CollectionInfo[] = []

export const CONTENT_ROOT = path.join(process.cwd(), 'content')

export function collectionInfo(kind: Collection): CollectionInfo {
  const info = COLLECTIONS.find(collection => collection.kind === kind)
  if (!info) throw new Error(`No collection named ${kind}`)
  return info
}

export function isCollection(kind: string): kind is Collection {
  return COLLECTIONS.some(collection => collection.kind === kind)
}

/** One collection's published entries, newest first. */
export function getCollection(kind: Collection, root = CONTENT_ROOT): Entry[] {
  return readEntries(path.join(root, kind), kind)
}

/** Every published single page (`content/pages/*.md`). */
export function getPages(root = CONTENT_ROOT): Entry[] {
  return readEntries(path.join(root, 'pages'), 'pages')
}

/** The single page at `/<slug>`, for the routes #852 adds. */
export function getPage(slug: string, root = CONTENT_ROOT): Entry | undefined {
  return getPages(root).find(page => page.slug === slug)
}

export function getCollectionEntry(
  kind: Collection,
  slug: string,
  root = CONTENT_ROOT
): Entry | undefined {
  return getCollection(kind, root).find(entry => entry.slug === slug)
}

/**
 * Every published entry the site serves: blog posts, then each collection in
 * hub order, then single pages.
 */
export function getAllEntries({
  root = CONTENT_ROOT,
  articles = path.join(process.cwd(), 'articles'),
}: { root?: string; articles?: string } = {}): Entry[] {
  return [
    ...getArticles(articles),
    ...COLLECTIONS.flatMap(collection => getCollection(collection.kind, root)),
    ...getPages(root),
  ]
}

/** `blog/<slug>`, `docs/<slug>`, `pages/<slug>`: how `related` names an entry. */
export function entryRef(entry: Pick<Entry, 'kind' | 'slug'>): string {
  return `${entry.kind}/${entry.slug}`
}

/** The `related` references that name a published entry, in their order. */
export function resolveRelated(
  refs: readonly string[],
  entries: readonly Entry[]
): Entry[] {
  const byRef = new Map(entries.map(entry => [entryRef(entry), entry]))
  return refs
    .map(ref => byRef.get(ref))
    .filter((entry): entry is Entry => entry !== undefined)
}

export type { EntryKind }

/**
 * The one param a `[slug]` route returns when its collection is empty. Under
 * Cache Components an empty `generateStaticParams` fails the build
 * (`next/dist/docs/01-app/03-api-reference/04-functions/generate-static-params.md`,
 * "at least one param"), so the route prerenders this and answers `notFound()`;
 * `proxy.ts` 404s the path before it is ever rendered.
 */
export const EMPTY_PARAM = '__none__'
