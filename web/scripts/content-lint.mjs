/**
 * Content lint (#846), run in the landing build beside #844's SEO audit.
 * Loads every published entry through the same loader the site uses (a bad
 * frontmatter shape throws here first, naming the file) and prints
 * `file: rule: actual` per finding. Any failure exits 1 and fails the build;
 * warnings print and pass.
 *
 * `--skip-repo-paths` skips only the check that each repo-path `sources:`
 * entry exists. The deploy build passes it: Vercel builds `landing/` alone, so
 * the repo root is not there to check against. The automatic guard is
 * `app/_seo-audit/content-sources.test.ts` in the root vitest suite, which
 * `npm run check:all`, CI and the AFK gates run: it fails on any repo-path
 * source that does not exist. `npm run check:landing` also runs this lint
 * without the flag, but nothing runs that automatically.
 */
import fs from 'node:fs'
import path from 'node:path'

import { entryRef, getAllEntries } from '../src/lib/content.ts'
import { duplicateKeywords, lintEntry } from './content-lint-rules.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const REPO_ROOT = path.resolve(ROOT, '..')
const SKIP_REPO_PATHS = process.argv.includes('--skip-repo-paths')

let entries
try {
  entries = getAllEntries({
    root: path.join(ROOT, 'content'),
    articles: path.join(ROOT, 'articles'),
  })
} catch (error) {
  console.error(`FAIL  ${error.message}`)
  process.exit(1)
}

const context = {
  repoPathExists: SKIP_REPO_PATHS
    ? () => true
    : file => fs.existsSync(path.join(REPO_ROOT, file)),
  knownRefs: new Set(entries.map(entryRef)),
  today: new Date().toISOString().slice(0, 10),
}

const failures = []
const warnings = []
let linted = 0
for (const entry of entries) {
  if (entry.kind === 'blog') continue
  linted += 1
  const result = lintEntry(entry, context)
  failures.push(
    ...result.failures.map(finding => ({ file: entry.file, ...finding }))
  )
  warnings.push(
    ...result.warnings.map(finding => ({ file: entry.file, ...finding }))
  )
}

failures.push(
  ...duplicateKeywords(entries.filter(entry => entry.kind !== 'blog'))
)

for (const { file, rule, actual } of warnings) {
  console.warn(`warn  ${file}: ${rule}: ${actual}`)
}
for (const { file, rule, actual } of failures) {
  console.error(`FAIL  ${file}: ${rule}: ${actual}`)
}
if (SKIP_REPO_PATHS) {
  console.log(
    'content-lint: repo-path sources not checked (--skip-repo-paths); app/_seo-audit/content-sources.test.ts checks them'
  )
}
console.log(
  `content-lint: ${linted} page(s) linted, ${failures.length} failure(s), ${warnings.length} warning(s)`
)
process.exit(failures.length > 0 ? 1 : 0)
