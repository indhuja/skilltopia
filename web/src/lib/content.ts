import path from 'node:path'

import { type Article, type EntryKind, getArticles } from './articles.ts'

/*
 * Every published entry the site serves. Skilltopia has only the blog, read
 * from `articles/`.
 *
 * Imports carry `.ts` so the build scripts (`scripts/*.mjs`) can load this
 * file under Node's type stripping.
 */

/** A page from any markdown source; the loader's `Article` under its general name. */
export type Entry = Article

export function getAllEntries({
  articles = path.join(process.cwd(), 'articles'),
}: { articles?: string } = {}): Entry[] {
  return getArticles(articles)
}

/** `blog/<slug>`: how `related` names an entry. */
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
