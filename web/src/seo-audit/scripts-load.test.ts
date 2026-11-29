import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

/*
 * Astro kit: github-projects landing/app/_seo-audit/scripts-load.test.ts with
 * the site's lib under `src/lib/`. The build scripts (`scripts/*.mjs`) load
 * `src/lib/**` TypeScript under plain Node type stripping, where an
 * extensionless import throws ERR_MODULE_NOT_FOUND. Vitest resolves those
 * imports, so only a real Node load catches a lib file that starts reaching one.
 */
const SITE = path.resolve(import.meta.dirname, '../..')
const SCRIPTS = path.join(SITE, 'scripts')

const libImports = [
  ...new Set(
    fs
      .readdirSync(SCRIPTS)
      .filter(file => file.endsWith('.mjs'))
      .flatMap(file =>
        [...fs.readFileSync(path.join(SCRIPTS, file), 'utf8').matchAll(/from '\.\.\/(src\/lib\/[^']+\.ts)'/g)].map(
          match => match[1]
        )
      )
  ),
]

describe('lib files the build scripts import', () => {
  it('finds some', () => {
    expect(libImports).toContain('src/lib/seo/crawl.ts')
  })

  it.each(libImports)('%s loads under plain Node', file => {
    expect(() =>
      execFileSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(path.join(SITE, file))})`], {
        cwd: SITE,
        stdio: 'pipe',
      })
    ).not.toThrow()
  })
})
