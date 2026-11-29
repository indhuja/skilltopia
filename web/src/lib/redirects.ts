import { type Entry, getAllEntries } from './content.ts'
import { PAGES } from './seo/routes.ts'

/*
 * Redirects from content (#846). Every `redirectFrom` path in frontmatter
 * becomes one permanent redirect to its entry, collected here and handed to
 * `redirects()` in `next.config.ts`, so a content ticket never edits config.
 */

export interface ContentRedirect {
  readonly source: string
  readonly destination: string
  readonly permanent: true
}

/**
 * One permanent redirect per `redirectFrom` source. Throws, naming the files,
 * on a source two entries claim or a source that is a live page (`livePaths`:
 * every path the site serves, entries included).
 */
export function collectRedirects(
  entries: readonly Pick<Entry, 'path' | 'file' | 'redirectFrom'>[],
  livePaths: Iterable<string>
): ContentRedirect[] {
  const live = new Set(livePaths)
  for (const entry of entries) live.add(entry.path)

  const claimedBy = new Map<string, string>()
  const redirects: ContentRedirect[] = []

  for (const entry of entries) {
    for (const source of entry.redirectFrom) {
      const owner = claimedBy.get(source)
      if (owner) {
        throw new Error(
          `${entry.file}: redirectFrom ${source} is already claimed by ${owner}`
        )
      }
      if (live.has(source)) {
        throw new Error(`${entry.file}: redirectFrom ${source} is a live page`)
      }
      claimedBy.set(source, entry.file)
      redirects.push({ source, destination: entry.path, permanent: true })
    }
  }

  return redirects
}

/** The site's redirects: every published entry's, checked against the registry. */
export function siteRedirects(): ContentRedirect[] {
  return collectRedirects(
    getAllEntries(),
    PAGES.map(page => page.path)
  )
}
