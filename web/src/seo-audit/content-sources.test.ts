import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { entryRef, getAllEntries } from '../lib/content'
import { lintEntry } from '../../scripts/content-lint-rules.mjs'

const LANDING = path.resolve(__dirname, '../..')
const REPO_ROOT = path.resolve(LANDING, '..')

/**
 * The repo-path `sources:` check against the real repo. The deploy build runs
 * the content lint with `--skip-repo-paths` because Vercel builds `landing/`
 * alone, so this root-suite test (run by `check:all`, CI and the AFK gates) is
 * what fails when a cited file is renamed or deleted.
 */
describe('content sources', () => {
  it('every repo-path source names a file that exists', () => {
    const entries = getAllEntries({
      root: path.join(LANDING, 'content'),
      articles: path.join(LANDING, 'articles'),
    })
    const context = {
      repoPathExists: (file: string) =>
        fs.existsSync(path.join(REPO_ROOT, file)),
      knownRefs: new Set(entries.map(entryRef)),
      today: new Date().toISOString().slice(0, 10),
    }
    const missing = entries
      .filter(entry => entry.kind !== 'blog')
      .flatMap(entry =>
        lintEntry(entry, context)
          .failures.filter(
            ({ rule, actual }) =>
              rule === 'sources' && actual.endsWith(' does not exist')
          )
          .map(({ actual }) => `${entry.file}: ${actual}`)
      )

    expect(missing).toEqual([])
  })
})
