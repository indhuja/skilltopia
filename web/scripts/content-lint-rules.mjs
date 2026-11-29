/**
 * The content lint's rules (#846), free of file I/O so the root vitest suite
 * can drive each one with a plain object. `content-lint.mjs` loads the entries
 * and feeds them. Every finding is `{ rule, actual }`; the runner prefixes the
 * file.
 */

/** Body-word floors, frontmatter and code blocks excluded. */
export const WORD_FLOORS = {
  guides: 900,
  compare: 900,
  features: 500,
  docs: 500,
  pages: 500,
}

/** Kinds that must say what they add and cite the repo for it. */
const FIRST_HAND_KINDS = new Set(['compare', 'features', 'guides', 'docs'])
const SOURCED_KINDS = new Set(['compare', 'features'])
export const MIN_FAQ = 3
export const STALE_COMPARE_DAYS = 180

/** True for a `sources` entry that names a repo file rather than a URL. */
export function isRepoPath(source) {
  return !/^[a-z][a-z0-9+.-]*:/i.test(source) && !source.startsWith('//')
}

/** `src/a.ts#L12` and `src/a.ts:12` both name `src/a.ts`. */
export function repoPathOf(source) {
  return source
    .replace(/#.*$/, '')
    .replace(/:\d+(?:-\d+)?$/, '')
    .replace(/^\.?\//, '')
}

function daysBetween(fromIso, toIso) {
  return Math.floor(
    (Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) /
      86_400_000
  )
}

/**
 * Every rule for one entry (blog posts are not linted). `context`:
 * `repoPathExists(path)`, `knownRefs` (a Set of `collection/slug`), and
 * `today` (ISO date).
 */
export function lintEntry(entry, { repoPathExists, knownRefs, today }) {
  const failures = []
  const warnings = []
  const fail = (rule, actual) => failures.push({ rule, actual })
  const warn = (rule, actual) => warnings.push({ rule, actual })
  const floor = WORD_FLOORS[entry.kind]
  if (floor === undefined) return { failures, warnings }

  if (entry.wordCount < floor) {
    fail('word-count', `${entry.wordCount} words (floor ${floor})`)
  }
  if (!entry.keyword) fail('keyword', 'missing')
  if (!entry.tldr) fail('tldr', 'missing')
  if (entry.faq.length < MIN_FAQ) {
    fail('faq', `${entry.faq.length} entries (need ${MIN_FAQ})`)
  }

  const repoSources = entry.sources.filter(isRepoPath)
  if (SOURCED_KINDS.has(entry.kind) && entry.sources.length === 0) {
    fail('sources', 'missing')
  }
  for (const source of repoSources) {
    if (!repoPathExists(repoPathOf(source))) {
      fail('sources', `${source} does not exist`)
    }
  }

  if (entry.kind === 'compare') {
    if (!entry.lastChecked) {
      fail('lastChecked', 'missing')
    } else if (daysBetween(entry.lastChecked, today) > STALE_COMPARE_DAYS) {
      warn(
        'lastChecked',
        `${entry.lastChecked} is ${daysBetween(entry.lastChecked, today)} days old (over ${STALE_COMPARE_DAYS})`
      )
    }
  }

  if (FIRST_HAND_KINDS.has(entry.kind)) {
    if (!entry.firstHand) fail('firstHand', 'missing')
    if (repoSources.length === 0) {
      fail(
        'sources',
        entry.sources.length === 0
          ? 'no repo-path source'
          : `no repo-path source among ${entry.sources.length} external source(s)`
      )
    }
  }

  for (const ref of entry.related) {
    if (!knownRefs.has(ref)) warn('related', `${ref} does not exist (yet)`)
  }

  return { failures, warnings }
}

/**
 * Two pages with one `keyword` compete for one results page (cannibalisation),
 * and the second usually loses. Cross-entry, so the runner calls it once over
 * every linted entry. Keywords compare case- and whitespace-insensitively.
 * Returns one `{ file, rule, actual }` failure per page in a clash.
 */
export function duplicateKeywords(entries) {
  const byKeyword = new Map()
  for (const entry of entries) {
    if (!entry.keyword) continue
    const key = entry.keyword.trim().toLowerCase().replace(/\s+/g, ' ')
    byKeyword.set(key, [...(byKeyword.get(key) ?? []), entry.file])
  }
  const failures = []
  for (const [keyword, files] of byKeyword) {
    if (files.length < 2) continue
    for (const file of files) {
      const others = files.filter(other => other !== file).join(', ')
      failures.push({
        file,
        rule: 'duplicate-keyword',
        actual: `"${keyword}" is also the keyword of ${others}`,
      })
    }
  }
  return failures
}
